"""Stateless Gradio endpoints for AI Study Assistant on Hugging Face ZeroGPU."""
import json
import os

os.environ["GRADIO_ANALYTICS_ENABLED"] = "False"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

import spaces
import gradio as gr
import torch
from huggingface_hub import hf_hub_download
from llama_cpp import Llama, LlamaGrammar
from transformers import AutoModel, AutoModelForCausalLM, AutoTokenizer


CHAT = "Qwen/Qwen3-4B-Instruct-2507"
CHAT_REV = "cdbee75f17c01a7cc42f958dc650907174af0554"
BGE = "BAAI/bge-m3"
BGE_REV = "5617a9f61b028005a4858fdac845db406aefb181"
CPU_CHAT = "unsloth/Qwen3-1.7B-GGUF"
CPU_REV = "d7f544eead698dbd1f15126ef60b45a1e1933222"
torch.set_num_threads(2)

chat_tokenizer = AutoTokenizer.from_pretrained(CHAT, revision=CHAT_REV)
chat_model = AutoModelForCausalLM.from_pretrained(
    CHAT, revision=CHAT_REV, dtype=torch.bfloat16, use_safetensors=True
).eval().to("cuda")
encoder_tokenizer = AutoTokenizer.from_pretrained(BGE, revision=BGE_REV)
encoder = AutoModel.from_pretrained(
    BGE, revision=BGE_REV, dtype=torch.float32, weights_only=True
).eval()
cpu_model = Llama(
    model_path=hf_hub_download(CPU_CHAT, "Qwen3-1.7B-Q4_K_M.gguf", revision=CPU_REV),
    n_ctx=8192, n_threads=2, n_threads_batch=2, verbose=False,
)


def parse_payload(raw):
    if not isinstance(raw, str) or len(raw) > 45000:
        raise ValueError("Payload too large")
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("Expected JSON object")
    return data


def embed(raw):
    texts = parse_payload(raw).get("texts")
    if not isinstance(texts, list) or not 1 <= len(texts) <= 64:
        raise ValueError("Expected 1 to 64 passages")
    if any(not isinstance(t, str) or not 1 <= len(t) <= 600 for t in texts):
        raise ValueError("Invalid passage")
    vectors = []
    with torch.inference_mode():
        for start in range(0, len(texts), 4):
            inputs = encoder_tokenizer(texts[start:start + 4], return_tensors="pt",
                                       padding=True, truncation=True, max_length=768)
            cls = encoder(**inputs).last_hidden_state[:, 0].float()
            vectors.extend(torch.nn.functional.normalize(cls, dim=-1).cpu().tolist())
    return json.dumps([[round(x, 6) for x in v] for v in vectors], allow_nan=False, separators=(",", ":"))


def conversation(raw):
    data = parse_payload(raw)
    messages = data.get("messages")
    if not isinstance(messages, list) or not 1 <= len(messages) <= 8:
        raise ValueError("Invalid conversation length")
    clean = []
    for item in messages:
        if not isinstance(item, dict) or item.get("role") not in ("system", "user", "assistant"):
            raise ValueError("Invalid role")
        if not isinstance(item.get("content"), str):
            raise ValueError("Invalid text")
        clean.append({"role": item["role"], "content": item["content"]})
    if sum(len(m["content"]) for m in clean) > 16000:
        raise ValueError("Conversation too long")
    limit = data.get("max_tokens", 650)
    if type(limit) is not int or not 1 <= limit <= 1800:
        raise ValueError("Invalid output limit")
    return clean, limit


def output_grammar(data):
    # Compile only bounded schemas defined here, never arbitrary client grammars.
    def record(**fields):
        return {"type": "object", "properties": fields, "required": list(fields), "additionalProperties": False}

    def array(item, count):
        return {"type": "array", "items": item, "minItems": count, "maxItems": count}

    kind = data.get("format")
    text = {"type": "string", "minLength": 1}
    if kind == "quiz":
        item = record(question=text, answer=text, wrong=array(text, 3), explanation=text)
        schema = record(questions=array(item, 5))
    elif kind in ("week", "month"):
        unit = record(focus=text, exercise=text)
        schema = record(overview=text, units=array(unit, 7 if kind == "week" else 10))
    elif kind == "scores":
        count = data.get("count")
        if type(count) is not int or not 1 <= count <= 12:
            raise ValueError("Invalid passage count")
        score = {"type": "integer", "enum": [0, 1, 2, 3]}
        schema = record(**{f"p{i}": score for i in range(count)})
    else:
        return None
    return LlamaGrammar.from_json_schema(json.dumps(schema), verbose=False)


def generate_cpu(raw):
    clean, limit = conversation(raw)
    prompt = "".join(
        f"<|im_start|>{m['role']}\n{m['content']}<|im_end|>\n" for m in clean
    ) + "<|im_start|>assistant\n<think>\n\n</think>\n\n"
    grammar = output_grammar(parse_payload(raw))
    try:
        result = cpu_model.create_completion(
            prompt, max_tokens=limit, temperature=0, grammar=grammar,
            stop=["<|im_end|>", "<|endoftext|>"],
        )
        return result["choices"][0]["text"].strip()
    finally:
        cpu_model.reset()


@spaces.GPU(duration=55)
def generate(raw):
    clean, limit = conversation(raw)
    prompt = chat_tokenizer.apply_chat_template(clean, tokenize=False, add_generation_prompt=True)
    inputs = chat_tokenizer(prompt, return_tensors="pt", add_special_tokens=False).to("cuda")
    start = inputs.input_ids.shape[1]
    if start > 10000:
        raise ValueError("Too many input tokens")
    with torch.inference_mode():
        result = chat_model.generate(**inputs, max_new_tokens=limit, do_sample=False,
                                     pad_token_id=chat_tokenizer.eos_token_id)
    return chat_tokenizer.decode(result[0, start:], skip_special_tokens=True).strip()


with gr.Blocks(title="AI Study Assistant") as demo:
    gr.Markdown(
        "# AI Study Assistant\n"
        "[Open the study app](https://yushuaiyuan618-web.github.io/personal-portfolio/study/)\n\n"
        "Shared Qwen3 4B (ZeroGPU), Qwen3 1.7B (CPU) and BGE-M3. Do not submit sensitive material. "
        "No document database or chat history is maintained by this app."
    )
    with gr.Accordion("API test", open=False):
        payload = gr.Textbox(label="Request JSON", lines=4)
        output = gr.Textbox(label="Response", lines=5)
        gr.Button("Generate").click(generate, payload, output, api_name="generate")
        gr.Button("Generate on CPU").click(generate_cpu, payload, output, api_name="generate_cpu", concurrency_id="cpu")
        gr.Button("Embed").click(embed, payload, output, api_name="embed", concurrency_id="cpu")

demo.queue(max_size=24, default_concurrency_limit=1).launch(show_error=False)
