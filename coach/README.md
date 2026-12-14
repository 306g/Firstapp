# RepLens · AI 健身动作教练

在 iPad 的 Safari 打开静态网页，选取 MP4 或 MOV 训练影片，即可查看骨架、关节角度、完成次数、每次的用时和相对得分。页面使用 HTML、CSS 和原生 JavaScript，无需账号、构建或后端。

## 用 GitHub Pages 上线

1. 将包含本目录的 PR 合并到仓库的 `main` 分支。保留 `coach/index.html`、`coach/assets/`、`coach/vendor/` 等文件及目录结构。
2. 在 GitHub 仓库打开 **Settings → Pages**。在 **Build and deployment → Source** 选择 **Deploy from a branch**。
3. 选择 **main** 和 **/ (root)**，点击 **Save**。若已经从此分支和目录发布，保持原设置即可。
4. 在 **Actions** 等待 **pages build and deployment** 完成。将 `coach/` 加在 Pages 给出的网站地址后面，例如 <https://306g.github.io/Firstapp/coach/>。原来的根目录首页继续可用。
5. 在 iPad Safari 打开该 HTTPS 地址。可以通过「分享 → 添加到主屏幕」创建快捷方式。

若 Pages 设置不可用，请检查仓库管理权限和当前方案是否支持该仓库的可见性。部署时只需上传项目文件，个人训练影片留在相册里。

## 怎么用

1. 选择动作。首次打开会载入带「示例影片」标记的片段，切换动作可看另外三组示例。
2. 点「从相册选择影片」，在系统选择器中选一段单人训练影片。页面自动开始分析，分析期间保持 Safari 在前台。可以取消、重试或更换影片。
3. 分析结束后，拖动时间条或慢放，切换「显示骨架」查看原始画面。选错动作时直接切换，应用会用本组已识别的关键点重新计次。
4. 查看「逐次数据」。点击一行可单独回放这一遍。第 1 下标为基准，偏差最大的一下用橙色标出。「导出 CSV」可保存本组数据，开始时间从影片开头算起。
5. 点「返回示例」或刷新页面即可清除当前分析。应用不保留个人历史记录。

## 拍摄和读数

固定机位、保持光线充足，画面中尽量只有一个人。先在起始姿势停一下，再开始做完整动作。每次都回到起始位置，结束后再停止录制。建议每段只拍一组。

| 动作 | 取景 | 测量角度 | 第一阶段 → 第二阶段 |
| --- | --- | --- | --- |
| 深蹲 | 侧面，脚踝入镜 | 髋－膝－踝 | 下蹲 → 起身 |
| 卧推 | 斜侧面，手肘不被杠铃片遮挡 | 肩－肘－腕 | 下放 → 上推 |
| 侧平举 | 正面，两臂和髋部入镜 | 髋－肩－肘 | 上举 → 下放 |
| 坐姿划船 | 侧面，回拉时手腕可见 | 肩－肘－腕 | 回拉 → 还原 |

- 浏览器解析 MP4/MOV 的原始时间戳。优先使用 WebCodecs 按显示顺序解码，不能使用时按各帧时间逐帧定位。每帧将长边缩到最多 720 像素，交给 MediaPipe Pose Landmarker Lite 的 VIDEO 模式，检测单人 33 个关键点。只绘制画面内可见的躯干和四肢骨架，角度标在所测关节旁。
- 在画面像素坐标上计算二维夹角。整组使用累计可见度更高的一侧。以 150 毫秒窗口做中值滤波，忽略低可信度的点。若连续丢失超过 0.35 秒，就重新寻找完整动作。起始角、转折角和最小幅度的条件见 [analysis.mjs](./analysis.mjs)。两个阶段均需至少 0.18 秒，转折处短暂停留的时间平分给前后两段。
- 第 1 个完整动作为 100 分。后续每次的最小、最大角度相对第 1 下每差 1° 各扣 1 分，每项上限 30 分。两个阶段的用时分别扣 `20 × |本次秒数 / 基准秒数 − 1|` 分，每项最多扣 20 分。最终在 0–100 之间取整。偏差按未取整的总扣分比较，并列时标出较早的一次。少于两次时不标偏差。
- 提醒只依据测得的角度和用时。高分表示与第 1 下接近，不能证明姿势正确或安全。遮挡、镜头移动、透视、衣物及多人入镜都会影响结果，必要时回看原片核对。

## 兼容性与隐私

建议使用较新的 iPadOS Safari，启用 JavaScript、WebAssembly 和 WebGL 2。MP4 和 MOV 是容器，实际可读性取决于设备对编码的支持。如打不开或分析中断，尝试改用 H.264 编码的 MP4，或先把长片剪成短片。高帧率影片需要更长的分析时间。

所有运行文件都由本站提供。打开示例只请求对应的示例媒体和关键点，首次分析本机影片时还需加载约 17 MB 的脚本、WebAssembly 和模型。应用不会把所选影片、文件名、关键点或分析结果发送到服务器。影片通过浏览器对象 URL 读取，分析结果保存在当前页面内存中。

## 开发与测试

在仓库根目录启动任意静态 HTTP 服务器。例如使用 Python 3 运行以下命令。

```sh
python3 -m http.server 3000
```

打开 <http://localhost:3000/coach/>。直接双击 HTML 文件可能被浏览器的本地模块加载限制拦截。

如已安装 Node.js 18 或更新版本，在仓库根目录运行以下测试，无需安装 npm 依赖。

```sh
node --test coach/tests/coach.test.mjs
```

测试覆盖不同帧率、两阶段方向与用时、遮挡、未完成动作、回放定位、评分和四段示例。示例的关键点由同一浏览器分析流程预先计算，页面使用同一计次与评分逻辑处理示例和本机影片。不同设备的实时推理可能产生少量差异。

## 资源与许可

- [MediaPipe Tasks Vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32) 的浏览器模块和 WebAssembly 文件位于 `vendor/`，含 SIMD 与兼容版本。[Pose Landmarker Lite 模型](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) 来自 Google，见 [BlazePose GHUM 模型卡](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) 与 [Apache 2.0 许可](./vendor/Apache-2.0.txt)。
- [Mediabunny 1.42.0 源码](https://registry.npmjs.org/mediabunny/-/mediabunny-1.42.0.tgz) 由 Vanilagy 和贡献者提供。使用未经修改的浏览器模块解析和解码影片，适用 [MPL 2.0](./vendor/MPL-2.0.txt)。
- 四段示例原片由 Goulart 在 [wger](https://wger.de/) 发布，包括[深蹲](https://wger.de/media/exercise-video/615/341081aa-218d-4011-8e71-fe3ffde3a20e.mp4)、[卧推](https://wger.de/media/exercise-video/73/cecd0535-c81e-4b13-a3bf-a54aeb6e784f.mp4)、[侧平举](https://wger.de/media/exercise-video/348/db747ec0-6f38-4735-a0e4-5e5048a7536c.mp4)和[坐姿划船](https://wger.de/media/exercise-video/1725/e5b7deff-3201-4e96-a6f9-64f0a316dd02.mp4)。示例经过裁剪、静音、缩放及转码，网页显示时另有调色和骨架叠加。示例片段及其衍生数据沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。
