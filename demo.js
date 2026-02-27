/**
 * GBF Player Demo - 演示如何使用 GBFPlayer (支持文件上传)
 */

(function() {
    'use strict';

    // 全局变量
    let player = null;
    let isAutoPlaying = false;
    let autoPlayTimer = null;
    let currentAnimIndex = 0;
    let uploadedFiles = {
        images: [],  // 支持多个图片
        js: null
    };

    // DOM 元素
    const elements = {
        loading: document.getElementById('loading'),
        statusDot: document.getElementById('statusDot'),
        statusText: document.getElementById('statusText'),
        currentAnim: document.getElementById('currentAnim'),
        fpsDisplay: document.getElementById('fpsDisplay'),
        durationDisplay: document.getElementById('durationDisplay'),
        speedSlider: document.getElementById('speedSlider'),
        speedVal: document.getElementById('speedVal'),
        scaleSlider: document.getElementById('scaleSlider'),
        scaleVal: document.getElementById('scaleVal'),
        intervalInput: document.getElementById('intervalInput'),
        animList: document.getElementById('animList'),
        animCount: document.getElementById('animCount'),
        consoleOutput: document.getElementById('consoleOutput'),
        // 上传相关
        uploadArea: document.getElementById('uploadArea'),
        imageFiles: document.getElementById('imageFiles'),
        jsFile: document.getElementById('jsFile'),
        imageFileList: document.getElementById('imageFileList'),
        jsFileName: document.getElementById('jsFileName'),
        // 按钮
        btnLoad: document.getElementById('btnLoad'),
        btnPlay: document.getElementById('btnPlay'),
        btnPause: document.getElementById('btnPause'),
        btnResume: document.getElementById('btnResume'),
        btnStop: document.getElementById('btnStop'),
        btnAuto: document.getElementById('btnAuto'),
        btnScreenshot: document.getElementById('btnScreenshot'),
        btnReset: document.getElementById('btnReset'),
        btnDumpBones: document.getElementById('btnDumpBones'),
        btnDumpBonesAll: document.getElementById('btnDumpBonesAll')
    };

    // 控制台输出
    function log(message, type = 'info') {
        const line = document.createElement('div');
        line.className = `log ${type}`;
        const time = new Date().toLocaleTimeString();
        line.textContent = `[${time}] ${message}`;
        elements.consoleOutput.appendChild(line);
        elements.consoleOutput.scrollTop = elements.consoleOutput.scrollHeight;
        console.log(`[${type}]`, message);
    }

    // 更新状态显示
    function updateStatus(text, isActive = true) {
        elements.statusText.textContent = text;
        elements.statusDot.style.background = isActive ? '#4ade80' : '#fbbf24';
    }

    // 启用/禁用控件
    function setControlsEnabled(enabled) {
        const controls = [
            elements.btnPlay,
            elements.btnPause,
            elements.btnResume,
            elements.btnStop,
            elements.btnAuto,
            elements.btnScreenshot,
            elements.btnReset,
            elements.btnDumpBones,
            elements.btnDumpBonesAll,
            elements.speedSlider,
            elements.scaleSlider,
            elements.intervalInput
        ];
        controls.forEach(el => {
            el.disabled = !enabled;
        });
    }

    // 更新加载按钮状态
    function updateLoadButton() {
        elements.btnLoad.disabled = !(uploadedFiles.images.length > 0 && uploadedFiles.js);
    }

    // 更新图片文件列表显示
    function updateImageFileList() {
        if (uploadedFiles.images.length === 0) {
            elements.imageFileList.innerHTML = '<span class="file-name empty">未选择</span>';
        } else {
            elements.imageFileList.innerHTML = uploadedFiles.images.map(f =>
                `<span class="file-name">${f.name}</span>`
            ).join('');
        }
    }

    // 处理图片文件上传
    function handleImageUpload(files) {
        for (const file of files) {
            if (file.type.startsWith('image/') || file.name.endsWith('.png') || file.name.endsWith('.jpg')) {
                uploadedFiles.images.push(file);
                log(`已添加图片: ${file.name}`, 'success');
            }
        }
        updateImageFileList();
        updateLoadButton();
    }

    // 处理 JS 文件上传
    function handleJsUpload(file) {
        if (!file.name.endsWith('.js')) {
            log('请选择 JS 动画文件', 'error');
            return;
        }
        uploadedFiles.js = file;
        elements.jsFileName.textContent = file.name;
        elements.jsFileName.classList.remove('empty');
        log(`已选择动画: ${file.name}`, 'success');
        updateLoadButton();
    }

    // 处理拖拽上传
    function handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        elements.uploadArea.classList.add('drag-over');
    }

    function handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        elements.uploadArea.classList.remove('drag-over');
    }

    function handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        elements.uploadArea.classList.remove('drag-over');

        const files = e.dataTransfer.files;
        for (const file of files) {
            if (file.name.endsWith('.js')) {
                handleJsUpload(file);
            } else if (file.type.startsWith('image/') || file.name.endsWith('.png')) {
                handleImageUpload([file]);
            }
        }
    }

    /**
     * 导出骨骼日志：遍历 CreateJS 显示树，记录每个叶子节点（Bitmap）
     * 在当前动画每一帧的全局变换。输出为 JSON 文件供对比。
     */
    function downloadJson(data, filename) {
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
    }

    function captureBoneLog(animName, options = {}) {
        if (!player || !player.npc) {
            return null;
        }

        const npcName = player.npcName;
        const shouldBuildLookup = options.buildLookup !== false;

        if (shouldBuildLookup || !_bitmapLookup) {
            buildBitmapLookup();
        }

        createjs.Ticker.removeEventListener('tick', player.stage);

        try {
            // 重新创建干净实例，设置 1:1 缩放和原点位置以获取原始坐标
            player._recreate();
            player.exportRoot.x = 0;
            player.exportRoot.y = 0;
            player.exportRoot.scaleX = 1;
            player.exportRoot.scaleY = 1;
            player.npc.gotoAndPlay(animName);

            const animKey = npcName + '_' + animName;
            const animClip = player.npc[animKey] || player.npc[animName];
            const totalFrames = animClip ? (animClip.totalFrames || 60) : 60;

            const result = {
                animation: animName,
                npc: npcName,
                totalFrames: totalFrames,
                fps: 30,
                frames: {}
            };

            for (let frame = 0; frame < totalFrames; frame++) {
                player.stage.update();
                const frameData = {};
                collectBoneTransforms(player.exportRoot, '', frameData, npcName);
                result.frames[frame] = frameData;
            }

            return result;
        } finally {
            // 恢复播放位置和缩放
            if (player.exportRoot) {
                player.exportRoot.x = player.options.centerX;
                player.exportRoot.y = player.options.centerY;
                player.exportRoot.scaleX = player._scaling;
                player.exportRoot.scaleY = player._scaling;
            }
            createjs.Ticker.addEventListener('tick', player.stage);
        }
    }

    function dumpBoneLog() {
        if (!player || !player.npc || !player.currentAnimation) {
            log('请先播放一个动画', 'error');
            return;
        }

        const animName = player.currentAnimation;
        const npcName = player.npcName;
        log(`开始导出骨骼日志: ${animName}`, 'info');

        const result = captureBoneLog(animName, { buildLookup: true });
        if (!result) {
            log('导出失败：无法获取骨骼数据', 'error');
            return;
        }

        downloadJson(result, `bone_log_js_${npcName}_${animName}.json`);

        // 恢复当前动画播放
        player.play(animName);
        log(`骨骼日志已导出: ${Object.keys(result.frames).length} 帧`, 'success');
    }

    function dumpAllBoneLogs() {
        if (!player || !player.npc) {
            log('请先加载动画', 'error');
            return;
        }

        const npcName = player.npcName;
        const animations = player.getAnimationList();
        if (!animations || animations.length === 0) {
            log('没有可导出的动画', 'error');
            return;
        }

        const previousAnim = player.currentAnimation;
        log(`开始导出全部骨骼日志: ${animations.length} 个动画`, 'info');

        buildBitmapLookup();

        const allResult = {
            npc: npcName,
            fps: 30,
            exportedAt: new Date().toISOString(),
            animationCount: animations.length,
            animations: {}
        };

        for (const animName of animations) {
            const result = captureBoneLog(animName, { buildLookup: false });
            if (result) {
                allResult.animations[animName] = {
                    totalFrames: result.totalFrames,
                    frames: result.frames
                };
            }
        }

        downloadJson(allResult, `bone_log_js_${npcName}_all_animations.json`);

        if (previousAnim) {
            player.play(previousAnim);
        }

        log(`全部骨骼日志已导出: ${Object.keys(allResult.animations).length}/${animations.length} 个动画`, 'success');
    }

    /**
     * 递归遍历 CreateJS 显示对象树，收集 Bitmap 叶子节点的全局变换。
     * 使用 sourceRect 来识别骨骼部件名称。
     */
    function collectBoneTransforms(displayObj, path, frameData, npcName) {
        if (!displayObj) return;

        if (displayObj instanceof createjs.Bitmap && displayObj.sourceRect) {
            const mtx = displayObj.getConcatenatedMatrix();
            if (mtx) {
                const a = mtx.a, b = mtx.b, c = mtx.c, d = mtx.d;
                // 用 sourceRect 作为唯一标识
                const sr = displayObj.sourceRect;
                const rectKey = sr.x + ',' + sr.y + ',' + sr.width + ',' + sr.height;
                // 尝试从 lib 中查找对应的类名
                const boneName = findBitmapClassName(displayObj) || ('bitmap_' + rectKey);
                // 如果同名骨骼已存在（多个实例），加后缀
                let finalName = boneName;
                let suffix = 2;
                while (frameData[finalName]) {
                    finalName = boneName + '_#' + suffix;
                    suffix++;
                }
                frameData[finalName] = {
                    x: r6(mtx.tx), y: r6(mtx.ty),
                    scaleX: r6(Math.sqrt(a*a + b*b)),
                    scaleY: r6(Math.sqrt(c*c + d*d)),
                    rotation: r6(Math.atan2(b, a) * 180 / Math.PI),
                    alpha: r6(displayObj.getConcatenatedDisplayProps().alpha),
                    visible: displayObj.visible && !displayObj._off,
                    regX: displayObj.regX || 0,
                    regY: displayObj.regY || 0,
                    sourceRect: rectKey
                };
            }
            return;
        }

        if (displayObj.children) {
            for (let i = 0; i < displayObj.children.length; i++) {
                const child = displayObj.children[i];
                const childPath = child.name || ('child_' + i);
                collectBoneTransforms(child, childPath, frameData, npcName);
            }
        }
    }

    /**
     * 尝试从 lib 中查找 Bitmap 对象对应的类名。
     * 通过比较 sourceRect 来匹配。使用缓存的查找表。
     */
    let _bitmapLookup = null;

    function buildBitmapLookup() {
        _bitmapLookup = {};
        if (!window.lib) return;
        for (const key in window.lib) {
            try {
                const cls = window.lib[key];
                if (cls && cls.prototype instanceof createjs.Bitmap) {
                    const tmp = new cls();
                    if (tmp.sourceRect) {
                        const sr = tmp.sourceRect;
                        const rectKey = sr.x + ',' + sr.y + ',' + sr.width + ',' + sr.height;
                        _bitmapLookup[rectKey] = key;
                    }
                }
            } catch (e) { /* ignore */ }
        }
        log(`构建 Bitmap 查找表: ${Object.keys(_bitmapLookup).length} 个部件`, 'info');
    }

    function findBitmapClassName(bitmap) {
        if (!bitmap.sourceRect || !_bitmapLookup) return null;
        const sr = bitmap.sourceRect;
        return _bitmapLookup[sr.x + ',' + sr.y + ',' + sr.width + ',' + sr.height] || null;
    }

    function r6(v) { return Math.round(v * 1000000) / 1000000; }

    // 渲染动画列表
    function renderAnimList() {
        if (!player) return;

        const anims = player.getAnimationList();
        elements.animCount.textContent = `(${anims.length})`;

        if (anims.length === 0) {
            elements.animList.innerHTML = '<p class="hint">没有找到可用的动画</p>';
            return;
        }

        elements.animList.innerHTML = '';
        anims.forEach(anim => {
            const btn = document.createElement('button');
            btn.className = 'btn';
            const friendlyName = player.getAnimationName(anim);
            btn.innerHTML = `${friendlyName}<small>${anim}</small>`;
            btn.dataset.anim = anim;
            btn.addEventListener('click', () => playAnimation(anim, btn));
            elements.animList.appendChild(btn);
        });

        log(`找到 ${anims.length} 个动画`, 'success');
    }

    // 播放动画
    function playAnimation(animName, btnElement = null) {
        if (!player) return;

        // 停止自动播放
        if (isAutoPlaying) {
            stopAutoPlay();
        }

        // 更新按钮状态
        document.querySelectorAll('#animList .btn').forEach(b => {
            b.classList.remove('active');
        });
        if (btnElement) {
            btnElement.classList.add('active');
        }

        // 播放
        player.play(animName);
        updateUI(animName);
        log(`播放动画: ${animName} (${player.getAnimationName(animName)})`);
    }

    // 更新 UI
    function updateUI(animName) {
        elements.currentAnim.textContent = `${player.getAnimationName(animName)} (${animName})`;
        const duration = player.getAnimationDuration(animName);
        elements.durationDisplay.textContent = duration ? `${duration.toFixed(2)}s` : '-';
    }

    // 开始自动播放
    function startAutoPlay() {
        const anims = player.getAnimationList();
        if (anims.length === 0) return;

        isAutoPlaying = true;
        elements.btnAuto.textContent = '停止自动播放';
        elements.btnAuto.classList.add('active');

        playNextAnimation();
        log('开始自动播放', 'info');
    }

    // 停止自动播放
    function stopAutoPlay() {
        isAutoPlaying = false;
        if (autoPlayTimer) {
            clearTimeout(autoPlayTimer);
            autoPlayTimer = null;
        }
        elements.btnAuto.textContent = '开始自动播放';
        elements.btnAuto.classList.remove('active');
        log('停止自动播放', 'info');
    }

    // 播放下一个动画
    function playNextAnimation() {
        if (!isAutoPlaying || !player) return;

        const anims = player.getAnimationList();
        const animName = anims[currentAnimIndex];

        // 更新按钮状态
        document.querySelectorAll('#animList .btn').forEach((btn, index) => {
            btn.classList.toggle('active', index === currentAnimIndex);
        });

        player.play(animName);
        updateUI(animName);

        currentAnimIndex = (currentAnimIndex + 1) % anims.length;

        // 设置下次播放
        const interval = parseFloat(elements.intervalInput.value) || 3;
        autoPlayTimer = setTimeout(playNextAnimation, interval * 1000);
    }

    // 从上传的文件加载动画
    async function loadFromFiles() {
        if (uploadedFiles.images.length === 0 || !uploadedFiles.js) {
            log('请先上传图片和 JS 文件', 'error');
            return;
        }

        const jsFile = uploadedFiles.js;
        const imageFiles = uploadedFiles.images;

        log(`开始加载...`, 'info');
        updateStatus('加载中...', false);

        try {
            // 销毁旧播放器
            if (player) {
                player.destroy();
                player = null;
            }

            // 清理全局状态
            window.lib = window.lib || {};
            window.images = window.images || {};

            // 清空动画列表
            elements.animList.innerHTML = '<p class="hint">加载中...</p>';
            elements.animCount.textContent = '(0)';

            // 创建新播放器
            player = new GBFPlayer('#animCanvas', {
                fps: 30,
                canvasSize: 600,
                centerX: 300,
                centerY: 450,
                scaling: 0.4
            });

            // 设置事件监听
            player
                .on('init', () => log('播放器初始化完成', 'success'))
                .on('load', (e) => {
                    log(`加载完成`, 'success');
                    if (e.requiredKeys) {
                        log(`需要的图片: ${e.requiredKeys.join(', ')}`, 'info');
                    }
                    if (e.missingKeys && e.missingKeys.length > 0) {
                        log(`缺少的图片: ${e.missingKeys.join(', ')}`, 'warn');
                    }
                })
                .on('play', (e) => log(`播放: ${e.animation}`))
                .on('pause', () => log('暂停'))
                .on('resume', () => log('恢复'))
                .on('stop', () => log('停止'))
                .on('complete', (e) => log(`动画完成: ${e.animation}`))
                .on('error', (e) => log(`错误: ${e.error.message}`, 'error'));

            // 初始化
            player.init();

            // 使用新的加载方法（自动检测图片 key）
            await player.loadFromFilesAdvanced(null, imageFiles, jsFile);

            // 渲染动画列表
            renderAnimList();

            // 启用控件
            setControlsEnabled(true);

            // 默认播放 wait 动画
            const anims = player.getAnimationList();
            if (anims.includes('wait')) {
                player.play('wait');
                updateUI('wait');
            } else if (anims.includes('setin')) {
                player.play('setin');
                updateUI('setin');
            } else if (anims.length > 0) {
                player.play(anims[0]);
                updateUI(anims[0]);
            }

            updateStatus('就绪');
            log('加载成功!', 'success');

        } catch (error) {
            log(`加载失败: ${error.message}`, 'error');
            updateStatus('加载失败', false);
            console.error(error);
        }
    }

    // 初始化事件监听
    function initEventListeners() {
        // 图片文件上传
        elements.imageFiles.addEventListener('change', (e) => {
            handleImageUpload(e.target.files);
        });

        // JS 文件上传
        elements.jsFile.addEventListener('change', (e) => {
            if (e.target.files[0]) {
                handleJsUpload(e.target.files[0]);
            }
        });

        // 拖拽上传
        elements.uploadArea.addEventListener('dragover', handleDragOver);
        elements.uploadArea.addEventListener('dragleave', handleDragLeave);
        elements.uploadArea.addEventListener('drop', handleDrop);

        // 清除按钮（双击上传区域清除已选文件）
        elements.uploadArea.addEventListener('dblclick', () => {
            uploadedFiles.images = [];
            uploadedFiles.js = null;
            elements.jsFileName.textContent = '未选择';
            elements.jsFileName.classList.add('empty');
            updateImageFileList();
            updateLoadButton();
            log('已清除所有文件', 'info');
        });

        // 加载按钮
        elements.btnLoad.addEventListener('click', loadFromFiles);

        // 播放控制
        elements.btnPlay.addEventListener('click', () => {
            const activeBtn = document.querySelector('#animList .btn.active');
            if (activeBtn) {
                playAnimation(activeBtn.dataset.anim, activeBtn);
            }
        });

        elements.btnPause.addEventListener('click', () => {
            if (player) {
                player.pause();
                updateStatus('已暂停', false);
            }
        });

        elements.btnResume.addEventListener('click', () => {
            if (player) {
                player.resume();
                updateStatus('播放中');
            }
        });

        elements.btnStop.addEventListener('click', () => {
            if (player) {
                player.stop();
                stopAutoPlay();
                updateStatus('已停止', false);
            }
        });

        // 自动播放
        elements.btnAuto.addEventListener('click', () => {
            if (isAutoPlaying) {
                stopAutoPlay();
            } else {
                startAutoPlay();
            }
        });

        // 速度控制
        elements.speedSlider.addEventListener('input', (e) => {
            const speed = parseFloat(e.target.value);
            elements.speedVal.textContent = speed.toFixed(1) + 'x';
            if (player) {
                player.setSpeed(speed);
                elements.fpsDisplay.textContent = `FPS: ${Math.round(30 * speed)}`;
            }
        });

        // 缩放控制
        elements.scaleSlider.addEventListener('input', (e) => {
            const scale = parseFloat(e.target.value);
            elements.scaleVal.textContent = scale.toFixed(1) + 'x';
            if (player) {
                player.setScale(scale);
            }
        });

        // 截图
        elements.btnScreenshot.addEventListener('click', async () => {
            if (player) {
                try {
                    await player.downloadScreenshot(`gbf_${Date.now()}.png`);
                    log('截图已保存', 'success');
                } catch (error) {
                    log('截图失败: ' + error.message, 'error');
                }
            }
        });

        // 重置
        elements.btnReset.addEventListener('click', () => {
            if (player) {
                player.setScale(0.4);
                player.setSpeed(1);
                elements.scaleSlider.value = 0.4;
                elements.scaleVal.textContent = '0.4x';
                elements.speedSlider.value = 1;
                elements.speedVal.textContent = '1.0x';
                elements.fpsDisplay.textContent = 'FPS: 30';

                const anims = player.getAnimationList();
                if (anims.includes('wait')) {
                    player.play('wait');
                    updateUI('wait');
                }
                log('已重置', 'info');
            }
        });

        // 导出骨骼日志
        elements.btnDumpBones.addEventListener('click', () => {
            if (!player || !player.npc) {
                log('请先加载动画', 'error');
                return;
            }
            dumpBoneLog();
        });

        elements.btnDumpBonesAll.addEventListener('click', () => {
            if (!player || !player.npc) {
                log('请先加载动画', 'error');
                return;
            }
            dumpAllBoneLogs();
        });
    }

    // 隐藏加载界面
    function hideLoading() {
        elements.loading.classList.add('hidden');
        setTimeout(() => {
            elements.loading.style.display = 'none';
        }, 500);
    }

    // 初始化
    function init() {
        log('GBF Player Demo 初始化', 'info');

        // 检查 CreateJS
        if (typeof createjs === 'undefined') {
            log('错误: CreateJS 未加载', 'error');
            elements.loading.innerHTML = '<p style="color:#f87171">错误: CreateJS 未加载</p>';
            return;
        }

        // 检查 GBFPlayer
        if (typeof GBFPlayer === 'undefined') {
            log('错误: GBFPlayer 未加载', 'error');
            elements.loading.innerHTML = '<p style="color:#f87171">错误: GBFPlayer 未加载</p>';
            return;
        }

        // 初始化文件名显示
        elements.jsFileName.classList.add('empty');
        updateImageFileList();

        // 初始化事件监听
        initEventListeners();

        // 隐藏加载界面
        hideLoading();

        log('准备就绪，请上传图片和 JS 文件', 'success');
        log('提示: 双击上传区域可清除已选文件', 'info');
    }

    // 页面加载完成后初始化
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
