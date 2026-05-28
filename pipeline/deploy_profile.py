import os
import subprocess
import sys

def main():
    git_path = r"C:\Users\Akshith\AppData\Local\GitHubDesktop\app-3.5.0\resources\app\git\cmd\git.exe"
    profile_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "github_profile"))
    os.makedirs(profile_dir, exist_ok=True)
    
    readme_content = """# Hi there, I'm Akshith Pachipulusu 👋

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Orbitron&weight=800&size=24&pause=1000&color=E10600&center=true&vCenter=true&width=600&lines=DATA+SCIENTIST;SOFTWARE+ENGINEER;F1+STRATEGY+ANALYST;COMPUTER+VISION+DEVELOPER" alt="Typing SVG" />
</p>

---

### 🏎️ About Me
I am a Data Scientist and Software Engineer passionate about sports analytics, telemetry data, computer vision, and building high-performance interactive web dashboards. I love taking complex, messy datasets (like Formula 1 telemetry feeds) and converting them into actionable strategic insights.

- 📈 Currently focusing on: **Lap time degradation modeling & race simulation engine design**
- 🛠️ Tech specialties: **Python, OpenCV, Pandas, JS, and Data Visualization**
- 📬 Connect with me: **[akshithakhi25@gmail.com](mailto:akshithakhi25@gmail.com)**

---

### 💻 Technologies & Toolbox

<p align="left">
  <!-- Languages -->
  <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/SQL-4479A1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" />
</p>

<p align="left">
  <!-- Libraries -->
  <img src="https://img.shields.io/badge/Pandas-150458?style=for-the-badge&logo=pandas&logoColor=white" />
  <img src="https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white" />
  <img src="https://img.shields.io/badge/OpenCV-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white" />
  <img src="https://img.shields.io/badge/Scikit_Learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white" />
  <img src="https://img.shields.io/badge/Chart.js-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white" />
</p>

---

### 🚀 Highlight Projects

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🏎️ <a href="https://github.com/akhiakshith/apexstrategy">ApexStrategy</a></h4>
      <img src="https://img.shields.io/badge/Live-Demo-red?style=flat-square&logo=gitbook&logoColor=white" />
      <p>An interactive F1 telemetry dashboard and pit stop window optimizer. Models tire degradation curves per compound using linear regression and predicts undercut success rates.</p>
      <i>Python, FastF1, Pandas, NumPy, JS, Chart.js, CSS</i>
      <br>
      👉 <b><a href="https://akhiakshith.github.io/apexstrategy/">Try the Live App</a></b>
    </td>
    <td width="50%" valign="top">
      <h4>🚗 <a href="https://github.com/akhiakshith/Automated-Low-Light-Car-Image-Enhancer-">Low Light Car Enhancer</a></h4>
      <p>A computer vision pipeline that automatically enhances and restores low-exposure images of vehicles and race track telemetry displays in night conditions.</p>
      <i>Python, OpenCV, Image Processing, NumPy</i>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>🍳 <a href="https://github.com/akhiakshith/Dishcovery">Dishcovery</a></h4>
      <p>A high-performance modern web app designed to browse, discover, and search recipes with clean UI filters.</p>
      <i>JavaScript, CSS, HTML5, Frontend API Integration</i>
    </td>
    <td width="50%" valign="top">
      <h4>💪 <a href="https://github.com/akhiakshith/fitness-hub">Fitness Hub</a></h4>
      <p>A centralized dashboard for scheduling workouts, tracking weight progression, and reviewing body mass statistics.</p>
      <i>HTML5, CSS3, JavaScript, LocalStorage</i>
    </td>
  </tr>
</table>

---

### 📊 GitHub Activity & Statistics

<div align="center">
  <table border="0">
    <tr>
      <td width="50%">
        <img src="https://github-readme-stats.vercel.app/api?username=akhiakshith&show_icons=true&theme=tokyonight&count_private=true&hide_border=true" width="100%" />
      </td>
      <td width="50%">
        <img src="https://github-readme-stats.vercel.app/api/top-langs/?username=akhiakshith&layout=compact&theme=tokyonight&hide_border=true" width="100%" />
      </td>
    </tr>
  </table>
  <br>
  <img src="https://github-readme-streak-stats.herokuapp.com/?user=akhiakshith&theme=tokyonight&hide_border=true" width="100%" />
</div>
"""
    
    # Write README file
    readme_path = os.path.join(profile_dir, "README.md")
    with open(readme_path, "w", encoding="utf-8") as f:
        f.write(readme_content)
    print(f"Created README.md at: {readme_path}")
    
    # Write empty gitignore
    gitignore_path = os.path.join(profile_dir, ".gitignore")
    with open(gitignore_path, "w") as f:
        f.write(".DS_Store\n")

    # Run Git setup
    def run_git(args):
        cmd = [git_path] + args
        res = subprocess.run(cmd, cwd=profile_dir, capture_output=True, text=True)
        if res.returncode != 0:
            print(f"Git Error: {res.stderr}", file=sys.stderr)
            return False
        return True

    print("Initializing profile Git repository...")
    run_git(["init"])
    run_git(["add", "."])
    run_git(["commit", "-m", "Initial commit - Premium profile README"])
    run_git(["branch", "-M", "main"])
    subprocess.run([git_path, "remote", "remove", "origin"], cwd=profile_dir, capture_output=True)
    run_git(["remote", "add", "origin", "https://github.com/akhiakshith/akhiakshith.git"])
    
    print("\n--- Profile Repository Created Successfully! ---")
    print(f"Repository Path: {profile_dir}")
    print("Next step: Create a blank repository named 'akhiakshith' on GitHub, then trigger the push command.")

if __name__ == "__main__":
    main()
