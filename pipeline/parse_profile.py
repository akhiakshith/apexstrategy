import re
import os

def main():
    filepath = r"C:\Users\Akshith\.gemini\antigravity\brain\d20563f5-18a5-4371-a0b5-f4a2bca9a028\.system_generated\steps\348\content.md"
    if not os.path.exists(filepath):
        print("Profile file not found.")
        return

    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    # Find repositories
    repos = set(re.findall(r'href="/akhiakshith/([a-zA-Z0-9_\-\.]+)"', content))
    
    # Filter out standard non-project tabs like 'following', 'followers', etc.
    ignore_keys = {"following", "followers", "repositories", "stars", "projects", "packages", "tab", "orgs"}
    filtered_repos = [r for r in repos if r.lower() not in ignore_keys and "." not in r]
    
    print("Found Repositories:")
    for r in sorted(filtered_repos):
        print(f"- {r}")

if __name__ == "__main__":
    main()
