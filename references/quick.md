# 固定条件题

填写生成的 JSON。单问直接填写。多问使用 parts，分别填 title 和 prompt，可共用 preset 和解析出处。params 用题设数据，删去不适用的字段。notes 只保留实际发生且值得分析的事件。每个事件给 label 和 steps，先写陈述句，算式按组放进子数组。按物理时间自动合成整问解析，推导顺序不同才另填 solution。

review.expected 填按[参考解或独立方法](../SKILL.md#解析对照)得到的预期值。键取末态或模型中的数字、布尔量，单位与模型一致。

| 题型 | 参数 | 事件名和可选标注 | 常用核对量 |
| --- | --- | --- | --- |
| linear | 初速 v0、加速度 a，默认均为 0。用时 t、位移 x、减速至停止三选一。停车用 until 取 rest | entry、arrival | end 秒、x 米、u 米每秒 |
| projectile | 初速度分量 vx、vy 和初高 h 默认 0，向右、向上为正，g 默认 10。省略 t 时到落地 | entry、apex、arrival。mark 取 components 显示速度分量 | x、y、vx、vy、speed、end、peakHeight、peakTime、landed |
| [belt](belt.md) | 带长 L、带速 v、摩擦因数 mu。可加 v0、g 和停带时刻 stop | entry、match、stop、arrival、rest。mark 取 friction 显示摩擦力 | end、match、slide、arrived、u、x |
| [ring](ring.md) | 质量 mA、mB，恢复系数 e，初始间隔 gap，碰撞次数 count | 键为从 1 起的碰撞序号。第二撞起 mark 可取 journey 对照路程或 angle 标角度 | end 以 T₀ 计，u、v 为末速度与初速之比，A、B 为有向位置（圈） |

直线和传送带预设默认只画主运动，需要速度图时将 params 中的 chart 设为真。linear 沿正方向运动，减速取负加速度，演示到反向之前。顶层 source 填出处，url 可放原卷链接。原文默认拼接题干和各问，另有完整文字可填 original。
