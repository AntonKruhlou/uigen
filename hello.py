import os
from openai import AzureOpenAI

ai_client = AzureOpenAI(
  api_key=os.environ.get("API_KEY"),
  azure_endpoint="https://ai-proxy.lab.epam.com",
  api_version="2024-02-01",
)

ai_response = ai_client.chat.completions.create(
  model="gpt-4o-mini-2024-07-18",
  temperature=0,
  messages=[
    {
      "role": "user",
      "content": "hello, who are you?",
    }
  ],
).choices[0].message.content

print(ai_response)