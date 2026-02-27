/**
 * GBF Animation Player - 独立的动画播放模块
 *
 * 基于 CreateJS 的碧蓝幻想动画播放器
 * 从 view/cjs_npc_demo.js 提取核心逻辑，移除 Backbone/RequireJS 依赖
 *
 * @version 1.0.0
 */

(function (global) {
    'use strict';

    // 修复 CreateJS 的 Bitmap 初始化问题
    // GBF 动画依赖于能够在初始化前设置 sourceRect
    function applyCreateJSFix() {
        if (!global.createjs || !global.createjs.Bitmap || global.createjs.Bitmap.prototype._isPatched) {
            return;
        }

        const originalBitmapInit = global.createjs.Bitmap.prototype.initialize;

        global.createjs.Bitmap.prototype.initialize = function (image) {
            if (this._initializing) return this;

            this._initializing = true;
            let tmp = this.sourceRect;

            if (image && image.crossOrigin == null) {
                // allow cross-content imagery
                image.crossOrigin = "anonymous";
            }

            try {
                originalBitmapInit.apply(this, [image]);
                if (tmp) {
                    this.sourceRect = tmp; // Restore the crop box!
                }
            } finally {
                delete this._initializing;
            }

            return this;
        };

        global.createjs.Bitmap.prototype._isPatched = true;
    }

    // 尝试立刻应用修复，或在此后的某个时刻应用
    applyCreateJSFix();

    // 兼容 Adobe Animate 导出中对 require(["lib/sound"], cb) 的调用。
    // 在纯浏览器环境（无 RequireJS）下提供最小 no-op shim，避免帧脚本抛错中断动画。
    function ensureRequireShim() {
        if (typeof global.require === 'function') {
            return;
        }

        const soundModule = {
            play: function () { },
            stop: function () { },
            pause: function () { },
            resume: function () { }
        };

        const shimRequire = function (deps, callback) {
            if (typeof deps === 'function') {
                deps();
                return;
            }

            if (Array.isArray(deps)) {
                const modules = deps.map(function (dep) {
                    if (typeof dep === 'string' && (dep === 'lib/sound' || dep.endsWith('/sound'))) {
                        return soundModule;
                    }
                    return {};
                });

                if (typeof callback === 'function') {
                    callback.apply(null, modules);
                }
                return;
            }

            if (typeof callback === 'function') {
                callback({});
            }
        };

        shimRequire.config = function () {
            return shimRequire;
        };
        shimRequire.toUrl = function (path) {
            return path;
        };

        global.require = shimRequire;
    }

    ensureRequireShim();

    // 动画常量
    const ANIMATIONS = {
        WAIT: "wait",
        WAIT_2: "wait_2",
        WAIT_3: "wait_3",
        TO_STB_WAIT: "setup",
        STB_WAIT: "stbwait",
        CHARA_SELECT: "chara_select",
        CHARA_IN: "chara_in",
        CHARA_OUT: "chara_out",
        ABILITY: "ability",
        ABILITY_WAIT: "ability_wait",
        SUMMON_ATTACK: "summon_atk",
        SUMMON_DAMAGE: "summon_dmg",
        MORTAL: "mortal",
        MORTAL_A: "mortal_A",
        MORTAL_A_1: "mortal_A_1",
        MORTAL_A_2: "mortal_A_2",
        MORTAL_B: "mortal_B",
        MORTAL_B_1: "mortal_B_1",
        MORTAL_B_2: "mortal_B_2",
        MORTAL_C: "mortal_C",
        MORTAL_C_1: "mortal_C_1",
        MORTAL_C_2: "mortal_C_2",
        ATTACK: "attack",
        ATTACK_SHORT: "short_attack",
        ATTACK_DOUBLE: "double",
        ATTACK_TRIPLE: "triple",
        ATTACK_QUADRUPLE: "quadruple",
        SPECIAL_ATTACK: "attack_2",
        ENEMY_ATTACK: "attack_3",
        CHANGE: "change",
        DEAD: "dead",
        DEAD_2: "dead_2",
        DAMAGE: "damage",
        DAMAGE_1: "damage_1",
        DAMAGE_2: "damage_2",
        WIN: "win",
        WIN1: "win1",
        WIN2: "win2",
        INVISIBLE: "invisible",
        HIDE: "hide",
        DOWN: "down",
        MISS: "miss",
        SUMMON: "summon",
        ABILITY_MOTION: "ab_motion",
        ABILITY_MOTION_2: "ab_motion_2",
        ABILITY_MOTION_3: "ab_motion_3",
        ABILITY_MOTION_4: "ab_motion_4",
        ENEMY_PHASE_1: "setin",
        ENEMY_PHASE_2: "setin_2",
        ENEMY_PHASE_3: "setin_3"
    };

    // 动画名称翻译
    const ANIMATION_NAMES = {
        'wait': '待机',
        'wait_2': '待机 (OD)',
        'wait_3': '待机 (Break)',
        'setup': '武器准备',
        'stbwait': '武器待机',
        'chara_select': '选择',
        'chara_in': '淡入',
        'chara_out': '淡出',
        'setin': '登场',
        'setin_2': '登场 2',
        'setin_3': '登场 3',
        'attack': '攻击',
        'short_attack': '攻击 1',
        'double': '二连击',
        'triple': '三连击',
        'quadruple': '四连击',
        'attack_2': '攻击 B',
        'attack_3': '攻击 C',
        'mortal_A': '奥义 A',
        'mortal_A_1': '奥义 A1',
        'mortal_A_2': '奥义 A2',
        'mortal_B': '奥义 B',
        'mortal_B_1': '奥义 B1',
        'mortal_B_2': '奥义 B2',
        'mortal_C': '奥义 C',
        'mortal_C_1': '奥义 C1',
        'mortal_C_2': '奥义 C2',
        'mortal': '奥义',
        'damage': '受伤',
        'damage_1': '受伤 A',
        'damage_2': '受伤 B',
        'dead': '死亡',
        'dead_2': '死亡 2',
        'win': '胜利',
        'win1': '胜利 1',
        'win2': '胜利 2',
        'invisible': '隐身',
        'hide': '隐藏',
        'down': '低血量',
        'miss': '闪避',
        'summon': '召唤',
        'summon_atk': '召唤攻击',
        'summon_dmg': '召唤伤害',
        'ab_motion': '技能 A',
        'ab_motion_2': '技能 B',
        'ab_motion_3': '技能 C',
        'ab_motion_4': '技能 D',
        'ability': '技能准备',
        'ability_wait': '技能等待',
        'charge': '蓄力'
    };

    /**
     * GBF 动画播放器类
     */
    class GBFPlayer {
        /**
         * 创建播放器实例
         * @param {string|HTMLCanvasElement} canvas - Canvas 元素或选择器
         * @param {Object} options - 配置选项
         */
        constructor(canvas, options = {}) {
            // 获取 canvas 元素
            this.canvas = typeof canvas === 'string'
                ? document.querySelector(canvas)
                : canvas;

            if (!this.canvas) {
                throw new Error('Canvas element not found');
            }

            // 默认配置
            this.options = {
                fps: 30,
                canvasSize: 600,
                scaling: 1,
                centerX: 300,
                centerY: 400,
                isEnemy: false,
                basePath: '',
                ...options
            };

            // 状态
            this.stage = null;
            this.exportRoot = null;
            this.npc = null;
            this.npcName = null;
            this.isPaused = false;
            this.isLoaded = false;
            this.currentAnimation = null;
            this.motionList = [];
            this.eventListeners = {};

            // 内部状态
            this._scaling = this.options.scaling;
            this._realSize = 1400;
            this._canvasSize = this.options.canvasSize;
        }

        /**
         * 初始化播放器
         * @returns {GBFPlayer} this
         */
        init() {
            // 设置 CreateJS
            createjs.Ticker.framerate = this.options.fps;
            createjs.Ticker.timingMode = createjs.Ticker.RAF_SYNCHED;

            // 创建舞台
            this.stage = new createjs.Stage(this.canvas);

            // 触发初始化完成事件
            this._emit('init');

            return this;
        }

        /**
         * 加载动画资源
         * @param {string} npcName - NPC 名称（如 'enemy_1200903', 'npc_3040370000_01'）
         * @param {Object} loadOptions - 加载选项
         * @returns {Promise<void>}
         */
        async load(npcName, loadOptions = {}) {
            const opts = {
                imagePath: null,
                jsPath: null,
                manifestPath: null,
                ...loadOptions
            };

            this.npcName = npcName;
            this.isLoaded = false;

            try {
                // 1. 加载图片资源
                const imagePath = opts.imagePath || `${this.options.basePath}${npcName}.png`;
                await this._loadImage(npcName, imagePath);

                // 2. 加载动画 JS 文件
                const jsPath = opts.jsPath || `${this.options.basePath}${npcName}.js`;
                await this._loadScript(jsPath);

                // 3. 如果有 manifest，加载额外资源
                if (opts.manifestPath) {
                    await this._loadManifest(opts.manifestPath);
                }

                // 4. 创建动画实例
                this._createAnimationInstance();

                this.isLoaded = true;
                this._emit('load', { npcName });

                return this;
            } catch (error) {
                this._emit('error', { error, npcName });
                throw error;
            }
        }

        /**
         * 从文件对象加载动画（支持上传文件）
         * @param {string} npcName - NPC 名称
         * @param {File} pngFile - PNG 图片文件
         * @param {File} jsFile - JS 动画文件
         * @returns {Promise<void>}
         */
        async loadFromFiles(npcName, pngFile, jsFile) {
            this.npcName = npcName;
            this.isLoaded = false;

            try {
                // 1. 从文件加载图片
                await this._loadImageFromFile(npcName, pngFile);

                // 2. 从文件加载 JS 脚本
                await this._loadScriptFromFile(jsFile);

                // 3. 创建动画实例
                this._createAnimationInstance();

                this.isLoaded = true;
                this._emit('load', { npcName });

                return this;
            } catch (error) {
                this._emit('error', { error, npcName });
                throw error;
            }
        }

        /**
         * 从 File 对象加载图片
         * @private
         */
        _loadImageFromFile(name, file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = new Image();
                    img.onload = () => {
                        window.images = window.images || {};
                        window.images[name] = img;
                        resolve(img);
                    };
                    img.onerror = () => reject(new Error(`Failed to load image from file: ${file.name}`));
                    img.src = e.target.result;
                };
                reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`));
                reader.readAsDataURL(file);
            });
        }

        /**
         * 从 File 对象加载脚本
         * @private
         */
        _loadScriptFromFile(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        // 创建 script 元素并执行
                        const script = document.createElement('script');
                        script.textContent = e.target.result;
                        document.body.appendChild(script);

                        // 给一点时间让脚本执行
                        setTimeout(resolve, 10);
                    } catch (error) {
                        reject(new Error(`Failed to execute script: ${file.name}`));
                    }
                };
                reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`));
                reader.readAsText(file);
            });
        }

        /**
         * 从 JS 文件内容中提取所需的图片 key 列表
         * @param {string} jsContent - JS 文件内容
         * @returns {Array<string>} 图片 key 列表
         * @private
         */
        _extractImageKeys(jsContent) {
            const keys = new Set();
            // 匹配 initialize(b.xxx) 或 initialize(c.xxx) 模式
            // b 通常是 images 对象
            const regex = /initialize\([a-z]\.([a-zA-Z0-9_]+)\)/g;
            let match = regex.exec(jsContent);
            while (match !== null) {
                keys.add(match[1]);
                match = regex.exec(jsContent);
            }
            return Array.from(keys);
        }

        /**
         * 从上传的文件加载动画（支持多个图片文件）
         * @param {string} npcName - NPC 名称（可选，会自动检测）
         * @param {File|File[]} imageFiles - 图片文件（单个或多个）
         * @param {File} jsFile - JS 动画文件
         * @returns {Promise<void>}
         */
        async loadFromFilesAdvanced(npcName, imageFiles, jsFile) {
            this.isLoaded = false;

            // 确保 imageFiles 是数组
            if (!Array.isArray(imageFiles)) {
                imageFiles = [imageFiles];
            }

            try {
                // 1. 先读取 JS 文件内容，获取所需的图片 key
                const jsContent = await this._readFileAsText(jsFile);
                const requiredKeys = this._extractImageKeys(jsContent);

                console.log('Required image keys:', requiredKeys);

                if (requiredKeys.length === 0) {
                    throw new Error('No image keys found in JS file');
                }

                // 2. 如果没有提供 npcName，从 JS 文件名或第一个图片 key 获取
                if (!npcName) {
                    npcName = requiredKeys[0];
                }
                this.npcName = npcName;

                // 3. 执行 JS 脚本
                await this._loadScriptFromContent(jsContent);

                // 4. 加载所有图片文件
                for (const imageFile of imageFiles) {
                    // 从文件名提取 key（去掉扩展名）
                    const fileKey = imageFile.name.replace(/\.[^.]+$/, '');

                    // 查找匹配的 required key
                    const matchedKey = requiredKeys.find(key =>
                        key === fileKey ||
                        fileKey.includes(key) ||
                        key.includes(fileKey)
                    );

                    const imageKey = matchedKey || fileKey;
                    console.log(`Loading image: ${imageFile.name} as key "${imageKey}"`);

                    await this._loadImageFromFile(imageKey, imageFile);
                }

                // 5. 检查是否所有需要的图片都已加载
                const missingKeys = requiredKeys.filter(key => !window.images[key]);
                if (missingKeys.length > 0) {
                    console.warn('Missing image keys:', missingKeys);
                }

                // 6. 创建动画实例
                this._createAnimationInstance();

                this.isLoaded = true;
                this._emit('load', { npcName, requiredKeys, missingKeys });

                return this;
            } catch (error) {
                this._emit('error', { error, npcName });
                throw error;
            }
        }

        /**
         * 读取文件为文本
         * @private
         */
        _readFileAsText(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`));
                reader.readAsText(file);
            });
        }

        /**
         * 从脚本内容加载
         * @private
         */
        _loadScriptFromContent(content) {
            return new Promise((resolve, reject) => {
                try {
                    const script = document.createElement('script');
                    script.textContent = content;
                    document.body.appendChild(script);
                    setTimeout(resolve, 10);
                } catch (error) {
                    reject(error);
                }
            });
        }

        /**
         * 加载图片
         * @private
         */
        _loadImage(name, src) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => {
                    window.images = window.images || {};
                    window.images[name] = img;
                    resolve(img);
                };
                img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
                img.src = src;
            });
        }

        /**
         * 加载脚本
         * @private
         */
        _loadScript(src) {
            return new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.onload = resolve;
                script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
                script.src = src;
                document.body.appendChild(script);
            });
        }

        /**
         * 加载 manifest 资源
         * @private
         */
        _loadManifest(manifestPath) {
            return new Promise((resolve, reject) => {
                const loader = new createjs.LoadQueue(false);
                loader.on('complete', resolve);
                loader.on('error', reject);
                loader.loadManifest(manifestPath);
            });
        }

        /**
         * 创建动画实例
         * @private
         */
        _createAnimationInstance() {
            // 确保 lib 存在
            if (!window.lib || !window.lib[this.npcName]) {
                throw new Error(`Animation "${this.npcName}" not found in lib`);
            }

            // 创建外层 Container
            this.exportRoot = new window.lib[this.npcName]();

            // 获取内层 MovieClip
            this.npc = this.exportRoot[this.npcName];

            if (!this.npc) {
                console.warn(`Inner MovieClip "${this.npcName}" not found, using exportRoot directly`);
                this.npc = this.exportRoot;
            }

            // 设置位置和缩放
            this.exportRoot.x = this.options.centerX;
            this.exportRoot.y = this.options.centerY;
            this.exportRoot.scaleX = this._scaling;
            this.exportRoot.scaleY = this._scaling;

            // 添加到舞台
            this.stage.addChild(this.exportRoot);

            // 启动 ticker
            createjs.Ticker.addEventListener('tick', this.stage);

            // 获取可用的动画列表
            this._buildMotionList();
        }

        /**
         * 构建动画列表
         * @private
         */
        _buildMotionList() {
            this.motionList = [];

            if (!this.npc) return;

            // 遍历查找可用的动画
            const children = this.npc;
            const namePrefix = this.npcName + '_';

            for (const key in children) {
                if (key.startsWith(namePrefix)) {
                    const animName = key.substring(namePrefix.length);
                    if (this.npc[key] && this.npc[key].timeline) {
                        this.motionList.push(animName);
                    }
                }
            }

            // 也检查 exportRoot 的直接子元素
            if (this.exportRoot.children && this.exportRoot.children[0]) {
                const firstChild = this.exportRoot.children[0];
                for (const key in firstChild) {
                    if (typeof firstChild[key] === 'object' &&
                        firstChild[key] &&
                        firstChild[key].timeline) {

                        // Strip prefix if the key starts with it
                        let cleanKey = key;
                        if (cleanKey.startsWith(namePrefix)) {
                            cleanKey = cleanKey.substring(namePrefix.length);
                        }

                        if (!this.motionList.includes(cleanKey)) {
                            this.motionList.push(cleanKey);
                        }
                    }
                }
            }

            // 去重并排序
            this.motionList = [...new Set(this.motionList)].sort();
        }

        /**
         * 播放动画
         * @param {string} animName - 动画名称
         * @param {Object} options - 播放选项
         */
        play(animName, options = {}) {
            if (!this.isLoaded || !this.npc) {
                console.warn('Player not loaded yet');
                return;
            }

            const opts = {
                recreate: true,  // 是否重新创建实例
                ...options
            };

            // 检查动画是否存在
            const animKey = this.npcName + '_' + animName;
            if (!this.npc[animKey] && !this.npc[animName]) {
                console.warn(`Animation "${animName}" not found`);
                // 尝试使用 wait 作为默认动画
                animName = 'wait';
            }

            this.currentAnimation = animName;

            // 重新创建实例确保干净状态
            if (opts.recreate) {
                this._recreate();
            }

            // 播放动画
            this.npc.gotoAndPlay(animName);

            // 更新 UI
            this._emit('play', { animation: animName });

            // 监听动画完成
            this._onAnimationComplete(animName);
        }

        /**
         * 重新创建动画实例
         * @private
         */
        _recreate() {
            if (!this.exportRoot) return;

            // 保存位置和缩放
            const x = this.exportRoot.x;
            const y = this.exportRoot.y;
            const scaleX = this.exportRoot.scaleX;
            const scaleY = this.exportRoot.scaleY;

            // 移除旧实例
            this.stage.removeChild(this.exportRoot);

            // 创建新实例
            this.exportRoot = new window.lib[this.npcName]();
            this.npc = this.exportRoot[this.npcName];

            // 恢复位置和缩放
            this.exportRoot.x = x;
            this.exportRoot.y = y;
            this.exportRoot.scaleX = scaleX;
            this.exportRoot.scaleY = scaleY;

            // 添加回舞台
            this.stage.addChild(this.exportRoot);
        }

        /**
         * 监听动画完成
         * @private
         */
        _onAnimationComplete(animName) {
            if (!this.npc) return;

            const animKey = this.npcName + '_' + animName;
            const timeline = this.npc[animKey] || this.npc[animName];

            if (timeline && timeline.duration) {
                const duration = timeline.duration;
                const frames = duration / this.options.fps * 1000;

                setTimeout(() => {
                    this._emit('complete', { animation: animName });
                }, frames);
            }
        }

        /**
         * 暂停播放
         */
        pause() {
            if (this.isPaused) return;
            this.isPaused = true;
            createjs.Ticker.removeEventListener('tick', this.stage);
            this._emit('pause');
        }

        /**
         * 恢复播放
         */
        resume() {
            if (!this.isPaused) return;
            this.isPaused = false;
            createjs.Ticker.addEventListener('tick', this.stage);
            this._emit('resume');
        }

        /**
         * 切换暂停/播放
         */
        toggle() {
            if (this.isPaused) {
                this.resume();
            } else {
                this.pause();
            }
        }

        /**
         * 停止播放
         */
        stop() {
            if (this.npc) {
                this.npc.stop();
            }
            this._emit('stop');
        }

        /**
         * 设置播放速度
         * @param {number} multiplier - 速度倍率 (0.1 - 5)
         */
        setSpeed(multiplier) {
            multiplier = Math.max(0.1, Math.min(5, multiplier));
            createjs.Ticker.framerate = this.options.fps * multiplier;
            this._emit('speed', { multiplier });
        }

        /**
         * 设置缩放
         * @param {number} scale - 缩放比例
         */
        setScale(scale) {
            this._scaling = scale;
            if (this.exportRoot) {
                this.exportRoot.scaleX = scale;
                this.exportRoot.scaleY = scale;
            }
            this._emit('scale', { scale });
        }

        /**
         * 设置位置
         * @param {number} x - X 坐标
         * @param {number} y - Y 坐标
         */
        setPosition(x, y) {
            if (this.exportRoot) {
                this.exportRoot.x = x;
                this.exportRoot.y = y;
            }
        }

        /**
         * 获取动画列表
         * @returns {Array} 动画名称列表
         */
        getAnimationList() {
            return this.motionList;
        }

        /**
         * 获取动画友好名称
         * @param {string} animName - 动画名称
         * @returns {string} 友好名称
         */
        getAnimationName(animName) {
            return ANIMATION_NAMES[animName] || animName;
        }

        /**
         * 获取动画时长
         * @param {string} animName - 动画名称
         * @returns {number} 时长（秒）
         */
        getAnimationDuration(animName) {
            if (!this.npc) return 0;

            const animKey = this.npcName + '_' + animName;
            const timeline = this.npc[animKey] || this.npc[animName];

            if (timeline && timeline.duration) {
                return timeline.duration / this.options.fps;
            }
            return 0;
        }

        /**
         * 销毁播放器
         */
        destroy() {
            createjs.Ticker.removeEventListener('tick', this.stage);

            if (this.stage && this.exportRoot) {
                this.stage.removeChild(this.exportRoot);
            }

            this.stage = null;
            this.exportRoot = null;
            this.npc = null;
            this.isLoaded = false;

            this._emit('destroy');
            this.eventListeners = {};
        }

        /**
         * 注册事件监听
         * @param {string} event - 事件名称
         * @param {Function} callback - 回调函数
         */
        on(event, callback) {
            if (!this.eventListeners[event]) {
                this.eventListeners[event] = [];
            }
            this.eventListeners[event].push(callback);
            return this;
        }

        /**
         * 移除事件监听
         * @param {string} event - 事件名称
         * @param {Function} callback - 回调函数
         */
        off(event, callback) {
            if (!this.eventListeners[event]) return this;

            if (callback) {
                this.eventListeners[event] = this.eventListeners[event]
                    .filter(cb => cb !== callback);
            } else {
                this.eventListeners[event] = [];
            }
            return this;
        }

        /**
         * 触发事件
         * @private
         */
        _emit(event, data = {}) {
            if (this.eventListeners[event]) {
                this.eventListeners[event].forEach(callback => {
                    callback({ type: event, ...data, player: this });
                });
            }
        }

        /**
         * 截图
         * @returns {Promise<Blob>}
         */
        async screenshot() {
            return new Promise((resolve, reject) => {
                try {
                    this.canvas.toBlob(blob => {
                        resolve(blob);
                    }, 'image/png');
                } catch (error) {
                    reject(error);
                }
            });
        }

        /**
         * 下载截图
         */
        async downloadScreenshot(filename = 'gbf_screenshot.png') {
            const blob = await this.screenshot();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            link.click();
            URL.revokeObjectURL(url);
        }
    }

    // 导出
    global.GBFPlayer = GBFPlayer;
    global.GBFAnimations = ANIMATIONS;
    global.GBFAnimationNames = ANIMATION_NAMES;

})(typeof window !== 'undefined' ? window : this);
