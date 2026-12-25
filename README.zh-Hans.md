# 数学

## 概述 {#overview}

用“数学”在 Aides 中离线研究实函数和小型数据集。把两条曲线画在一起，看看它们在哪里相交，或估算曲线在指定区间内的带符号面积。计算结果为数值近似值。

## 功能 {#features}

- 计算函数在某一点的值、求实根或估算定积分。
- 在同一张图中比较两个函数，用滑块调节参数。Aides 解析表达式后，用支持的 TeX 子集显示公式。
- 最多绘制 256 对十进制坐标，各点之间不连线。可以缩放图表、在表格中查看采样坐标，或保存 PNG 和 CSV。CSV 包含采样点、曲线断点和检测到的交点。
- 可单独连接“绘图器文稿”，用来源 Mac 上的绘图器打开已有的 `.gcx` 文件。

## 开始使用 {#getting-started}

1. 安装“数学”后，将它加入一个领域。启用“数学计算”，并将“函数”视图连接到它。要试用数据示例，还需连接“散点图”。
2. 打开“函数”，点“计算”来比较默认的两条曲线。仅打开视图不会运行计算。
3. 调整“参数 a”或区间后，再点“计算”。如果只想画一条曲线，清空选填的 `g(x)`。只有绘图比较时才会用到它。

## 示例 {#examples}

### 比较两条曲线

将 `f(x)` 设为 `a*sin(x)`，`g(x)` 设为 `cos(x)`，参数 `a` 设为 `1`。区间起点和终点分别输入 `0` 和 `2*pi`。图中应标出两个交点，横坐标约为 π/4 和 5π/4。

### 估算定积分

选择“计算 f 的定积分”，在 `f(x)` 中输入 `x^2`，区间设为从 `0` 到 `1`。点“计算”，结果应接近三分之一。

### 绘制散点

在“散点图”中每行输入一对坐标，再点“绘制散点”。以下五个点落在同一条抛物线上。

~~~text
-2, 4
-1, 1
0, 0
1, 1
2, 4
~~~

### 书写规则

请写出乘号。支持括号、十进制数、科学记数法、常数 `pi`（`π`）和 `e`、变量 `x` 和 `a`，以及 `+ - * / ^`。指数限于 −16 到 16 的整数。可用函数有 `sin`、`cos`、`tan`（角度用弧度表示）、`sqrt`、`abs`、`ln` 和 `exp`。乘除从左向右结合，乘方从右向左结合，乘方优先于负号。

## 使用条件 {#requirements}

需要 Aides 0.8.1 或更高版本，支持原生渲染器 v4、`plotView` v1 和 Apple 文件能力 v1。无需外部账户。打开文稿还需要所选 Mac 已安装绘图器，并且文稿在该设备上有本地副本。

### 数值限制

- 表达式最多 192 个字符、96 个词法单元。解析递归深度上限为 16，语法树高度上限为 12。区间端点和求值点各限 64 个字符，须为常量，绝对值不超过 1,000,000。区间宽度至少为 10⁻⁷。参数 a 的范围是 −10 到 10。中间值的绝对值不超过 10¹²，三角函数的输入限于 ±1,000,000。
- 每次计算最多访问 200,000 个表达式节点。宿主还独立限制内存、处理器占用和运行时间，并负责取消。超出计算预算后不会返回部分数值结果。
- 每条曲线采样 161 个点。无法确定连续性的区段会断开，也无法在该区段上积分。即使奇点可去，曲线也可能留有空隙。缩放只改变可见区域。需要更密集的采样时，请缩小区间并重新计算。
- 求根和求交点依据孤立的采样零点及连续区间上的符号变化。二分法最多迭代 56 次，绝对残差不超过 10⁻⁸，每次最多标出 64 个点。结果为空表示在当前采样精度下未发现根。采样点之间的相切点、靠得很近的交点可能漏检。连续多个采样点重合时会另行提示。
- 定积分使用自适应辛普森法，递归深度上限为 36，绝对误差目标为 10⁻⁸。误差估计来自显示舍入之前的局部差值。结果标签最多显示九位有效数字，数值输出和 CSV 坐标保留完整浮点精度。算法使用补偿求和，区间关于零对称时会先合并对称点的函数值。输入数值、乘积、商或幂若下溢为零，则拒绝该次计算。浮点舍入、尖峰和混叠等因素可能影响精度，误差估计无法保证严格的误差上界。

## 权限 {#permissions}

“函数”和“散点图”视图都能使用“数学计算”。另行允许 Agent 访问后，也可以在聊天中请求计算。计算在 Aides 的隔离环境中运行，无法调用子操作或访问存储、网络和系统，不能调用“绘图器文稿”，也不能将图表转换为 `.gcx` 文件。

要打开已有文件，请把“绘图器文稿”单独连接到“在绘图器中打开”。只有该视图才能请求文件操作。建议只选一个本地 `.gcx` 文件。若选择文件夹，视图可以列出其中各项的元数据。Aides 会核对所选文件及当前版本。脚本不会读取文稿或构造路径。

确认前请核对文件和来源 Mac。绘图器可能切换到前台。若文件仅在云端，请先在来源 Mac 上单独下载。授权被撤销或文件有变时，请重新选择。结果不明时，请先检查绘图器再决定是否重试。

## 开发 {#development}

使用 Node.js 24.12 或更高版本。将 AIDES_COMPONENT_CLI 设为 Aides-Project/components 仓中 cli/index.mts 的绝对路径，工具版本须与工作流中固定的已审阅提交一致。在本仓根目录运行以下命令。

~~~sh
node "$AIDES_COMPONENT_CLI" publication check --version 1.0.0
node "$AIDES_COMPONENT_CLI" inspect
node "$AIDES_COMPONENT_CLI" validate
node "$AIDES_COMPONENT_CLI" locales
node "$AIDES_COMPONENT_CLI" test
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-grapher.json
node --test 'test/**/*.test.{js,mjs,cjs,ts,mts,cts}'
node "$AIDES_COMPONENT_CLI" package
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

将 AIDES_COMPONENT_RUNNER 设为调试版 AidesComponentRunner 的绝对路径，即可在 QuickJS 中重跑数值测试。在同一环境中运行 `node test/cancel.mjs` 检查隔离环境中的取消和恢复。仅使用合成数据。

将 AIDES_DEBUG_SERVER 指向兼容的隔离调试版 AidesServer，然后分别测试两个离线页面的安装、授权、操作和卸载。

~~~sh
for sample in compare scatter; do
  node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" dist/*.zip "test/fixtures/$sample.json"
done
~~~

ZIP 仅用于隔离测试。正式安装须通过 Aides 签名目录。官方 GitHub Release 只记录变更，不提供组件安装包。

## 参与贡献 {#contributing}

请阅读[贡献指南](CONTRIBUTING.md)和[开发检查表](AGENTS.md)。变更行为时请附合成回归用例，并更新[变更日志](CHANGELOG.zh-Hans.md)。

## 许可 {#license}

采用 [MIT 许可](LICENSE)。分发副本时请保留版权和许可声明。
