# Technical Pipeline（官方源 → 独立可上色部件）

## 1. 环境与依赖

- Node.js + `three`（在 `E:/AiPackage/node_modules/three`）
- `playwright-core` + Edge 浏览器（截图自检）
- Python3（GLB 结构诊断，可选）
- 拆分核心模块：`E:/AiPackage/src/splitShell.js`（导出 `splitShellByMask`）

## 2. 官方 GLB 结构（GPW1）

`gpw1-official.glb` 有 5 个 mesh（米单位）：
- Mesh1 (mi=0)：传感器镜片组件
- Mesh2 (mi=1)：传感器镜片组件2
- Mesh3 (mi=2)：底部壳体（脚垫、电源键、DPI 键、充电触点所在）
- shadow_plane (mi=3)：忽略
- Mesh5 (mi=4, prim0=主体壳 / prim1=底部环片细节)

**坐标变换**（必须严格照搬，否则部件错位）：
```js
root.rotation.y = -Math.PI/2; root.updateMatrixWorld(true);
let box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3());
const sc = 2.6 / Math.max(sz.x, sz.z); root.scale.setScalar(sc); root.updateMatrixWorld(true);
box = new THREE.Box3().setFromObject(root); const c = box.getCenter(new THREE.Vector3());
root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y; root.updateMatrixWorld(true);
const MM = 125/2.6; // 48.077 mm per scene unit
```

## 3. 部件树与拆分方法

| 部件 | 来源 | 方法 |
|---|---|---|
| 左/右主按键 | shell (mi=4,pi=0) | `component()` 面拓扑扩散 + seal；种子左 `[-0.22,0.78,-0.42]` 右 `[0.22,0.78,-0.42]`；角度阈值 10° |
| 上盖 | shell 全壳 | seal(shellRaw, [0,-0.01,0]) |
| 滚轮/4侧键 | shell + partmask | `splitShellByMask(shell, mask, 9)`，取 `hot-wheel`/`hot-side-*` |
| 下盖 | botMesh (mi=2,pi=0) | seal(meshToRaw(botMesh), [0,0.01,0]) |
| 底部红色圆盖 | 程序化圆柱 | 半径 15mm、厚 2mm、64 段、中心 Z≈30mm |
| 传感器窗 | m4p1 连通块 c0+c1 | weld + seal，向下 0.25mm |
| 电源键 | botMesh c8+c11 | weld + seal，向下 0.5mm |
| DPI 键 | botMesh c9+c10 | weld + seal，向下 0.5mm（用户裁决放底部） |
| 充电触点 | m4p1 c2+c3 | weld + seal，向下 0.4mm |
| 前脚垫 | botMesh c7 | weld + seal，向下 1mm |
| 后脚垫 | botMesh c0+c1+c2 | 各片分别 weld+seal 后合并（用户裁决前后2组） |

新增底部细节的连通块索引来自 `analyze_all_bottom.py` / `map_bottom.mjs` 的实测结果，不要凭照片估算。

## 4. 封闭算法（seal）

`component()` 与 UV 细分得到的都是开放面片，必须封闭成立体件：
1. 统计边，找出只出现 1 次的边（边界环）。
2. 复制全部顶面顶点，沿指定方向（如世界 -Y）偏移作为底面。
3. 顶面三角反转成底面三角。
4. 逐边界边缝侧壁：`[a,b,botB],[a,botB,botA]`。
5. 结果：boundary=0（封闭）。

**weld**：按坐标（tol=1e-6）合并重复顶点，去除退化三角，避免官方连通块自带的非流形放大。

新增细节部件先 `weld` 再 `seal`；后脚垫 3 片各自 `weld+seal` 后合并，避免合并 seal 产生非流形。

## 5. GLB 写入（易错点）

`build_final_from_source.mjs` 的 `writeGLB()`：
- 每部件独立 POSITION/NORMAL/TEXCOORD_0/indices accessor + 独立材质（`baseColorFactor`）。
- indices 用 `Uint32Array`（componentType 5125）。
- bufferView byteOffset 必须 4 字节对齐（`pad4`）。
- **重要**：`buffers[0].byteLength` 必须等于实际拼装的 bin 字节长度，不要用声明值累加，否则 accessor 读出越界/错位。
- 若在原 GLB 上追加 bufferView，offset 基于**实际 BIN chunk 长度**（`fileLen - (20 + jsonChunkLen + 8)`），不是声明的 byteLength。

写入后必须用独立脚本回读验证（`boundary`、`badIdx`），不能只信构建脚本内部统计。

## 6. 验证清单

- [ ] 节点数 = 部件数，材质数 = 部件数（独立材质）
- [ ] 每部件 boundary=0；nonman 只余官方自带（上盖21/下盖330/后脚垫36）
- [ ] 主按键尺寸约 25.9×15.4×38.1mm；整体约 63.5×40×125mm
- [ ] 对照色斜视/俯视/底视：部件位置正确、独立分色、无串色、无溢出、无飞出
- [ ] 官方色斜视：整体正常白色鼠标，无破洞、无缺失
- [ ] 隔离显示各部件：形状完整、边界清晰

## 7. 交付流程

1. 测试版放 `测试版_*/` 子目录，不覆盖正式文件。
2. 更新测试查看器（改 `loader.load` 路径、标题、配色表）。
3. `present_files` 展示截图 + 测试 GLB 给用户确认。
4. 用户确认后：`cp` 备份正式文件（加 `.bak-before-*` 后缀），再替换。
5. 同步更新 `查看器.html`（部件数、PHOTO/CONTRAST/OFFICIAL 配色表）与 `部件清单.md`。
6. 用正式查看器再跑一次截图验证加载正常。
7. 弹窗询问反馈 → 写 feedback-log → 迭代 Skill。

## 8. 已知未解问题

- **主按键梳齿锯齿**：见 `SKILL.md`「锯齿陷阱」。component 面拓扑切割的固有产物，4 条修复路线已验证无效。若用户坚持要消除，需实现「平滑轮廓 + 外壳曲面投影」新算法，动手前先向其说明并裁决。
