# GBF 动画播放器模块

独立的碧蓝幻想动画播放模块，基于 CreateJS 实现。

## 文件结构

```
player/
├── gbf-player.js   # 核心播放器类
├── demo.html       # 演示页面
├── demo.js         # 演示脚本
├── style.css       # 样式文件
└── README.md       # 说明文档
```

## 快速开始

### 方式一：手动上传文件

1. 打开 `demo.html`
2. 点击上传区域或拖拽 `.png` 和 `.js` 文件
3. 点击"加载动画"按钮
4. 从动画列表选择要播放的动画

### 方式二：代码调用

```html
<!-- 1. 引入依赖 -->
<script src="../createjs.js"></script>
<script src="gbf-player.js"></script>

<!-- 2. 创建 Canvas -->
<canvas id="animCanvas" width="600" height="600"></canvas>

<script>
// 3. 使用播放器
const player = new GBFPlayer('#animCanvas', {
    fps: 30,
    centerX: 300,
    centerY: 450,
    scaling: 0.4
});

player.init();

// 方式 A: 从文件对象加载（推荐）
const pngFile = document.querySelector('#pngInput').files[0];
const jsFile = document.querySelector('#jsInput').files[0];
await player.loadFromFiles('enemy_1200903', pngFile, jsFile);

// 方式 B: 从路径加载
// await player.load('enemy_1200903');

// 4. 播放动画
player.play('wait');
</script>
```

## API 文档

### 构造函数

```javascript
new GBFPlayer(canvas, options)
```

**参数:**
- `canvas` - Canvas 元素或选择器
- `options` - 配置选项
  - `fps` - 帧率，默认 30
  - `canvasSize` - 画布大小，默认 600
  - `scaling` - 缩放比例，默认 1
  - `centerX` - 中心 X 坐标，默认 300
  - `centerY` - 中心 Y 坐标，默认 400
  - `basePath` - 资源基础路径，默认 ''
  - `isEnemy` - 是否是敌人，默认 false

### 方法

| 方法 | 描述 |
|------|------|
| `init()` | 初始化播放器 |
| `load(npcName, options)` | 从路径加载动画资源 |
| `loadFromFiles(npcName, pngFile, jsFile)` | 从上传的文件加载动画 |
| `play(animName, options)` | 播放指定动画 |
| `pause()` | 暂停播放 |
| `resume()` | 恢复播放 |
| `toggle()` | 切换暂停/播放 |
| `stop()` | 停止播放 |
| `setSpeed(multiplier)` | 设置播放速度 (0.1-5) |
| `setScale(scale)` | 设置缩放比例 |
| `setPosition(x, y)` | 设置位置 |
| `getAnimationList()` | 获取可用动画列表 |
| `getAnimationName(animName)` | 获取动画友好名称 |
| `getAnimationDuration(animName)` | 获取动画时长（秒） |
| `screenshot()` | 截图，返回 Promise<Blob> |
| `downloadScreenshot(filename)` | 下载截图 |
| `destroy()` | 销毁播放器 |
| `on(event, callback)` | 注册事件监听 |
| `off(event, callback)` | 移除事件监听 |

### 事件

| 事件 | 描述 | 数据 |
|------|------|------|
| `init` | 初始化完成 | - |
| `load` | 资源加载完成 | `{ npcName }` |
| `play` | 开始播放 | `{ animation }` |
| `pause` | 暂停 | - |
| `resume` | 恢复 | - |
| `stop` | 停止 | - |
| `complete` | 动画完成 | `{ animation }` |
| `speed` | 速度改变 | `{ multiplier }` |
| `scale` | 缩放改变 | `{ scale }` |
| `error` | 发生错误 | `{ error, npcName }` |
| `destroy` | 播放器销毁 | - |

### 使用示例

#### 基础使用

```javascript
const player = new GBFPlayer('#canvas');
player.init();

await player.load('npc_3040370000_01');
player.play('attack');
```

#### 事件监听

```javascript
player
    .on('load', (e) => console.log('加载完成:', e.npcName))
    .on('play', (e) => console.log('播放:', e.animation))
    .on('complete', (e) => console.log('完成:', e.animation))
    .on('error', (e) => console.error('错误:', e.error));
```

#### 自动播放循环

```javascript
const anims = player.getAnimationList();
let index = 0;

function playNext() {
    player.play(anims[index]);
    index = (index + 1) % anims.length;
}

player.on('complete', playNext);
playNext();
```

## 动画名称对照

| 内部名称 | 显示名称 |
|---------|---------|
| wait | 待机 |
| attack | 攻击 |
| mortal_A | 奥义 A |
| mortal_B | 奥义 B |
| damage | 受伤 |
| dead | 死亡 |
| setin | 登场 |
| win | 胜利 |
| ... | ... |

完整列表见 `GBFAnimationNames` 对象。

## 注意事项

1. **资源文件**: 需要 `.png` 图片和 `.js` 动画文件
2. **跨域**: 如果资源在不同域，需要配置 CORS
3. **性能**: 大量动画可能影响性能，建议及时销毁不用的实例

## 与原项目对比

| 特性 | 原项目 (cjs_npc_demo.js) | 独立模块 (gbf-player.js) |
|------|-------------------------|-------------------------|
| 依赖 | Backbone + RequireJS | 无 |
| 模块化 | AMD | UMD/全局变量 |
| 事件系统 | Backbone Events | 自定义事件 |
| 配置 | 硬编码 | 可配置 |
| 用途 | 完整演示 | 可集成到其他项目 |

## 从原项目迁移

如果你正在从 `view/cjs_npc_demo.js` 迁移，主要变化：

```javascript
// 旧代码 (cjs_npc_demo)
var view = new cjs_npc_demo({
    cjsList: action.cjs,
    canvasSelector: ".cjs-npc-demo-" + index,
    // ...
});
view.cjsRender();
view.playAnim('wait', actions, damage);

// 新代码 (gbf-player)
var player = new GBFPlayer('.cjs-npc-demo-' + index, {
    scaling: 0.4
});
player.init();
await player.load(npcName);
player.play('wait');
```
