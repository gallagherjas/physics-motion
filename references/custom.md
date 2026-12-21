# 完整接口

只在需要动态求解时提供 solve。用 [inspect.mjs](../scripts/inspect.mjs) 按名称获取导入语句和实际参数顺序。只需固定新场景时用 [scene](scene.md)。

## 自定义题目

- source、url、stem 分别为出处、原卷链接和题干。original 默认拼接题干和各问。可用原件或完整文字替换。
- parts 按题序排列。多问各有 title 和 prompt，initial 默认第 1 问。默认用关键帧 steps 合成解答，仅推导次序不同才单列 solution。两者均以陈述句开头，后接文字或成组算式子数组。支持分式 frac 和上下标 sub、sup。
- 仅在需要比较的问上启用可调参数。在 inputs 按名称登记 label、options、initial 和可选的 format。各问用 inputs 列出启用的参数名。solve 接收当前参数，part 从 1 开始。
- solve 返回模型。end 是物理结束时刻，seconds 是播放秒数，默认 8。at 按时刻取状态，draw 接收状态和画布尺寸，返回含 svg 和锚点的对象。
- events 按 time 递增。给需点选的事件加 note，含 label、steps 和可选的 when、mark。mark 接收底图对象与状态，只返回附加 SVG。
- 每问的 review.compare 接收模型和参数，按物理量名称返回实测值、独立预期值组成的二元数组。依据见[解析对照](../SKILL.md#解析对照)。

## 复用模型

[传送带](belt.md)、[圆环](ring.md)与[直线运动](quick.md)均可直接返回预设模型。linearMotion 接收参数和 entry、arrival 两处注解，状态为时刻 t、位移 x、速度 u、加速度 ax。

velocityChart 依次接收状态、画布尺寸和模型，按事件切段绘制非负的分段线性速度。状态提供 t、u，模型提供 end、v0、chartMax、events 和 at，事件须含起点。

## 绘图速查

点为横纵坐标对，左上为原点，向右、向下为正。画布宽高为 w、h。元素返回可拼接的 SVG。颜色用 color 的 a、b 区分物体，accent 标重点，ink、minor、faint 分层。表中括号内参数可省。

| 图意 | 组件 |
| --- | --- |
| 基本图形和文字 | ball、block、rect、circle、line、path、label、legend |
| 力箭头、轨迹、角度、标尺 | arrow、vector、trail、angleMark、dimension |
| 机械装置与场 | incline、spring、pulley、uniformField |
| 变换和排版 | coordinates 映射物理坐标，place 旋转局部画面，fitScene 等比缩放 |

coordinates 以向上为正，place 内部的 SVG 仍以向下为正。转角均取逆时针弧度。pulley 给两端点即可沿切线绕绳，默认顺时针。uniformField 的方向用 in 表示向里，out 表示向外，平面内用方向向量，inside 可筛选边界。legend 的每行按名称、读数、颜色排列。

incline 取板底左端、倾角、板长、从下到上的物块列表。物块可填沿板位置 x、宽高 w 和 h、名称 name、颜色 ink。传 wheelX 自动连接切线绳，单块可指定自由端 ropeEnd。返回的 p 用沿板和法向坐标定位，force 按同一坐标取起点、分量、文字及可选颜色和文字位置。受力图放在 mark 中。
