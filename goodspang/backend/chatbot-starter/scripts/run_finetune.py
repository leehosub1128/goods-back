import os
from openai import OpenAI

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

train_file = client.files.create(
    file=open("data/finetune/train.jsonl", "rb"),
    purpose="fine-tune",
)
valid_file = client.files.create(
    file=open("data/finetune/valid.jsonl", "rb"),
    purpose="fine-tune",
)

job = client.fine_tuning.jobs.create(
    model="gpt-4.1-mini-2025-04-14",
    training_file=train_file.id,
    validation_file=valid_file.id,
    suffix="goodsboys-cs-ko",
)

print("train_file:", train_file.id)
print("valid_file:", valid_file.id)
print("job_id:", job.id)
