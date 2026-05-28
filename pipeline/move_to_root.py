import os
import shutil
import sys

def main():
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    dash_dir = os.path.join(root_dir, "dashboard")
    
    if not os.path.exists(dash_dir):
        print("Dashboard directory not found or already moved.")
        return

    print("Moving files from dashboard/ to root...")
    for item in os.listdir(dash_dir):
        src = os.path.join(dash_dir, item)
        dst = os.path.join(root_dir, item)
        
        # If destination already exists, delete it first to avoid conflicts
        if os.path.exists(dst):
            if os.path.isdir(dst):
                shutil.rmtree(dst)
            else:
                os.remove(dst)
        
        shutil.move(src, dst)
        print(f"Moved {item} to root.")
        
    shutil.rmtree(dash_dir)
    print("Deleted empty dashboard/ directory.")

if __name__ == "__main__":
    main()
