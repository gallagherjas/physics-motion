# Physics Motion · 让物理题动起来

把高中物理题做成可以离线打开的交互动画。先完整看一遍运动，再点关键帧，回到对应时刻查看受力图和公式推导。

## 安装

如果你的 AI 助手支持从 GitHub 安装 Skill，可以直接发送这句话。

> 帮我安装 GitHub 上的 gallagherjas/physics-motion。

也可以[下载 ZIP](https://github.com/gallagherjas/physics-motion/archive/refs/heads/main.zip)，解压后将包含 `SKILL.md` 的目录命名为 `physics-motion`，放进助手的技能目录。在该目录执行 `npm install` 安装构建依赖。

生成网页需要 Node.js 22 或更高版本和 npm。生成后用浏览器打开 HTML 即可播放。

## 试一道题

把题目截图或文字连同下面的要求一起发给助手。

> 用 physics-motion 把这道题做成互动网页。保留原题和出处，连续播放运动过程，点击关键帧时显示受力分析和解题步骤。

比如做电梯下行题，可以同时查看电梯的位置、乘客的受力和位移图的切线。切换到减速下行的时刻，就能看出电梯仍向下运动，乘客的加速度却向上。

一次发送多道题，可以让助手合成一份可搜索的题集。若有参考答案，建议一并提供，方便核对临界条件、数值和选项。

## 制作与扩展

- [工作流程](SKILL.md)说明如何建题、核对解析、生成和检查成品。
- [运动预设](references/quick.md)涵盖直线运动、传送带、抛体运动和圆环碰撞。
- [自定义场景](references/scene.md)和[绘图接口](references/custom.md)用于其他题型。
- [批量生成](references/batch.md)说明如何组织多题清单，导出单个 HTML 或按需加载的题集。

分享前请核对题干、图示和推导，尤其是运动方向变化与临界状态。
