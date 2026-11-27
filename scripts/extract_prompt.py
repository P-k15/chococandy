import json

transcript_path = r'C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\.system_generated\logs\transcript_full.jsonl'
output_path = r'C:\Users\Lenovo\.gemini\antigravity\brain\133975e6-9e99-4598-9dd3-16a9230918df\step_8619_prompt.txt'

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        if '"step_index":8619' in line:
            data = json.loads(line)
            content = data.get('content', '')
            with open(output_path, 'w', encoding='utf-8') as out:
                out.write(content)
            print('Saved prompt, length:', len(content))
            for i, l in enumerate(content.split('\n')):
                if l.startswith('#'):
                    print(f'{i}: {l}')
            break
