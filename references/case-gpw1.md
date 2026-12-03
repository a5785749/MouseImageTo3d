# 案例库：GPW1（罗技 G Pro Wireless）

本文件是**已完成的真实案例**，含 GPW1 全部具体参数与已验证方案。做 GPW1 或类似对称游戏鼠标时按需读取；做其他型号时只借鉴方法，不要照搬数值。

## 1. 关键路径与资源
- 官方源：`E:/AiPackage/public/models/gpw1-official.glb`
- 分件遮罩：`E:/AiPackage/public/models/gpw1-partmask.bin`（4096×4096 RGBA；R=左键、G=右键、B=滚轮）
- 拆分核心：`E:/AiPackage/src/splitShell.js` 的 `splitShellByMask`
- 已验证构建：`E:/AiPackage/gpw1-recolor-delivery/build_final_from_source.mjs`
- 最终配色底模：`E:/AiPackage/gpw1-recolor-delivery/测试版_重建_v22/GPW1_黑色_LOGO灯_侧键外移_0p0015.glb`（MD5 f433d90edb88281fd3c2b0ef00491d14，111MB；用户 2026-12-03 确认可用并交付到桌面 `模型文件/GPW1_改色底模_最终版.glb`）

## 2. 官方 GLB 结构（5 个 mesh，米单位）
- Mesh1 (mi=0)：传感器镜片组件
- Mesh2 (mi=1)：传感器镜片组件2
- Mesh3 (mi=2)：底部壳体（脚垫、电源键、DPI 键、充电触点所在）
- shadow_plane (mi=3)：忽略
- Mesh5 (mi=4, prim0=主体壳 / prim1=底部环片细节)

## 3. 坐标变换（必须严格照搬，否则部件错位）
```js
root.rotation.y = -Math.PI/2; root.updateMatrixWorld(true);
let box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3());
const sc = 2.6 / Math.max(sz.x, sz.z); root.scale.setScalar(sc); root.updateMatrixWorld(true);
box = new THREE.Box3().setFromObject(root); const c = box.getCenter(new THREE.Vector3());
root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y; root.updateMatrixWorld(true);
const MM = 125/2.6; // 48.077 mm per scene unit
```

## 4. 部件树（16 部件）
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

底部细节连通块索引来自 `analyze_all_bottom.py` / `map_bottom.mjs` 实测，不要凭照片估算。

## 5. 主按键最终方案：partmask 直接分类（v25，首选）
- 当用户要求「完全重做」或前缘贴外沿不满意时，优先用此方案，不要再走轮廓裁剪/component/bbox 猜测。
- 核心：`shellRaw` 细分 3 次（30760→1968640 面），每个子三角面按 UV 重心重采样 partmask.bin：R→左键、G→右键、其余→上盖。天然互补切割、共享精确边界，前缘自动贴合官方原始边界（平直横线贴外沿，不是绕滚轮的山峰）。
- 分类逻辑：`if(r&&!g&&!b)return 'L'; if(g&&!r&&!b)return 'R'; return 'body'`
- 形态裁决：用户参考截图的「山峰状」是绕滚轮的内侧边界；v25 是平直贴外沿。二者不同，动手前弹窗让用户选。用户已接受 v25 平直贴外沿（2026-12-02）。
- seal：沿顶点法线下沉 depth=0.006，底环法线复制顶环（消斜视拉链）。其余 13 部件沿用官方 splitShellByMask。
- 验证：16 部件 boundary 全 0；右键 4 条/上盖 25 条 nonman 属官方源固有。文件约 115MB。
- 勿改滚轮槽颜色：partmask 的 B/RB 归上盖，滚轮槽显示上盖色但独立滚轮凸起覆盖其上，俯视/斜视均正常；曾尝试挖掉 B 通道又撤销。

## 6. 官网对照：按键前缘贴合外边沿（v21）
- 用户诉求：紫色按键前缘要「和外边沿一样」——覆盖到鼠标最前端外轮廓，不是停在滚轮附近留一块上盖。
- 分清三条边（勿搞反）：①按键**后缘**=滚轮下方那条横向弧线；②按键**前缘**=一直延伸到鼠标最前端外轮廓；③**内侧边界**=绕滚轮槽的山峰/圆顶。此前把③当成①去对照官网，方向错。
- 官网素材：罗技中国香港官网 GPW1 页面 `logitech.com/zh-hk/shop/p/pro-wireless-mouse.910-005274`；原图 `resource.logitech.com/content/dam/gaming/en/products/pro-wireless-gaming-mouse/gallery-1..5.png`。黑色同色图用 CSS `brightness(2.6) contrast(1.7) grayscale(1)` 提亮看分界。
- 前缘贴外边沿做法（`make_outline_v21.cjs`）：保留原环外侧段(0..31)与中缝段(48..end)，把前缘段换成外壳前缘测量点（x=-0.52→z=-0.63、-0.30→-0.84、-0.16→-0.925、-0.13→-0.94，收到滚轮槽边 x=-0.10→z=-0.62），Chaikin×3，用 v16 同款裁剪脚本构建。按键 z 尺寸 36.4→37.4。
- v20 失败：把前缘换成二次贝塞尔做成尖楔，更差。别再用单纯贝塞尔桥硬连前缘。
- 保留：前缘与最外层边沿间约 1-2mm 红色（滚轮槽/上盖结构需要），用户认可。

## 7. 按键上缘折角与接缝（v19 收尾）
- 折角在滚轮槽附近 x≈-0.11、z≈-0.86~-0.914 的来回尖刺（72 点完整环索引 38–42）。
- Chaikin 对来回尖刺无效：×3 后最大折角仍 78.7°。先显式把尖刺段替换成单调圆滑桥（6 点），再做 Chaikin×3 → 584 点轮廓，最大折角 48.8°、平均 1.5°。见 `make_smooth_outline_v6.mjs`。
- 高倍复核仍见尖峰（v17-v19）：deviceScaleFactor 5 的滚轮区裁剪里很明显，尖端 x≈-0.129/z≈-0.898。纯 Chaikin 加到 sm6 峰顶坐标纹丝不动，普通局部拉普拉斯几乎无效。
- 定向压平尖峰（`make_outline_v17.cjs`）：对凸起段（索引 286-336、z<-0.84、x∈[-0.22,-0.09]）按深度比例往后推 z（`z += push·t²`，push≈0.02），两端羽化权重渐变到 0 保证衔接，再局部拉普拉斯×4 + Chaikin。峰顶 -0.898→-0.878，尖峰变圆顶。t¹ 均匀压平（v18）会制造双重台阶，勿用。
- v19：再做一轮 Chaikin（sm3，4672 点，最大折角 7.9°），俯视圆顺、斜视接缝不退化。保留一处固有「肩部」（圆顶后一小段较平再下降），是按键绕滚轮槽的宏观必需形状，强抹会串色/缝隙，用户已认可。
- 真正轮廓裁剪（`build_outline_v15.mjs`）：不要按三角面重心分类。对跨轮廓的三角面，沿三条边用二分求与轮廓的交点，切成内/外两片；交点按边缓存复用，按键与上盖得到完全一致的边界顶点。空间索引按 z 分桶做水平射线。主按键 nonman 降到 0。
- 统一侧壁法线（`build_outline_v16.mjs`）：斜视接缝的细密点线来自 seal 侧壁法线从外壳法线插值到向下法线造成的明暗斑驳（仅看上盖可见大理石纹），不是缝隙或深度冲突。把底环法线复制顶环法线即可消除。

## 8. 官网黑色材质（线性空间）
- `baseColorFactor` 是**线性空间**，写 0.05 经 sRGB 转换会渲染成深灰（约 61/255），不是黑。
- GPW1 官网黑色：外壳/按键/侧键线性值 **0.017**，上盖 0.014，滚轮 0.030，roughness 0.62（滚轮 0.48）。
- 查看器必须配 `RoomEnvironment` PMREM 环境贴图 + ACES 色调映射，灯光 Hemisphere 0.6 + 方向光 1.6/0.8；否则黑色死板偏灰。

## 9. 侧键斑驳修复（2026-12-03 最终交付方案）
- 用户截图：回退版上色后侧键出现青黑交错斑驳（摩尔纹），「侧键和中间都有」。青色=对照色右侧侧键色，本地完整复现。
- 归属诊断：隐藏上盖后侧键干净 → 证明是**上盖保留侧键槽位面与独立侧键贴片共面**导致 self z-fighting，非侧键自身破损。隐藏上盖对比法是定位共面冲突的高效手段。
- 方案对比：① v26 挖侧键槽版（`build_fix_sidekey.cjs`）能消斑驳但黑色状态侧键周围留白边缝隙，弃用；② **侧键微外移**（最终采用，`build_sidekey_offset.cjs`）：保留回退版完整上盖不挖槽，仅把 4 个侧键顶点沿 X 外移 0.0015（约 0.075mm 真实尺寸），稳定压在上盖之上。
- 最终文件通过 16 部件/16 材质/LOGO 内嵌/下盖 OPAQUE 校验，对照色侧键干净、俯视无串色、黑色斜视无白缝、底视官方原始状态正常。

## 10. 底盖线（历史，已回退不用，文件保留）
- 用户先要求底盖不透明，多轮补丁裁剪（v14/v25/v30/v32/v33/v35）均被否定；后要求彻底重做底部拓扑（v39 用官方下盖整体外轮廓生成封底面）；再要求下盖全透明；最后要求「回到做不透明之前」。
- 最终裁决：回到 `GPW1_黑色_LOGO灯_内嵌贴图.glb`（12-02 19:25，官网黑材质 v2 + 内嵌原厂 LOGO/灯，底盖为官方原始 seal 状态、无补丁），并在此基线上做侧键微外移修复。
- 底盖各方案的失败教训与正确做法见 `known-pitfalls.md`，如需重做该线再读。
