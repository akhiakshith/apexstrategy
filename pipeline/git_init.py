import subprocess
import os
import sys

def main():
    git_path = r"C:\Users\Akshith\AppData\Local\GitHubDesktop\app-3.5.0\resources\app\git\cmd\git.exe"
    cwd = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    
    if not os.path.exists(git_path):
        print(f"Error: Bundled Git not found at {git_path}", file=sys.stderr)
        sys.exit(1)
        
    def run_git(args):
        cmd = [git_path] + args
        print(f"Executing: {' '.join(cmd)}")
        res = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
        if res.returncode != 0:
            print(f"Git Warning/Error:\n{res.stderr}", file=sys.stderr)
            return False
        if res.stdout:
            print(res.stdout)
        return True

    print("--- Initializing Git Repository ---")
    run_git(["init"])
    run_git(["add", "."])
    run_git(["commit", "-m", "Initial commit - ApexStrategy F1 telemetry dashboard"])
    run_git(["branch", "-M", "main"])
    
    # Remove existing remote if it exists
    subprocess.run([git_path, "remote", "remove", "origin"], cwd=cwd, capture_output=True)
    
    run_git(["remote", "add", "origin", "https://github.com/akhiakshith/apexstrategy.git"])
    print("--- Repository Initialized & Connected to Remote ---")

if __name__ == "__main__":
    main()
