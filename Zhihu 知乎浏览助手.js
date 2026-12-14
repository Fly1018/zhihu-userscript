// ==UserScript==
// @name                      Zhihu 知乎浏览助手
// @name:zh-CN                Zhihu 知乎浏览助手
// @name:en                   Zhihu Enhancer Tools
// @description               增强功能：批量保存图片、一键文章截图、保存为 Markdown文件（右键点击时改为复制 Markdown）、一键发送到思源笔记、图片自动去水印、知乎视频一键下载；问题页隐藏右侧栏、正文居中加宽，顶栏精简并居中搜索框。
// @description:zh-CN         增强功能：批量保存图片、一键文章截图、保存为 Markdown文件（右键点击时改为复制 Markdown）、一键发送到思源笔记、图片自动去水印、知乎视频一键下载；问题页隐藏右侧栏、正文居中加宽，顶栏精简并居中搜索框。
// @description:en            Enhanced Features: Batch save images, one-click article screenshot, export as Markdown file (switch to copy Markdown on right-click), one-click send to SiYuan, automatic image watermark removal, one-click download for Zhihu videos; hide the question page right sidebar, widen the centered answer column, and slim down the top bar with a centered search box.
// @namespace                 https://www.runningcheese.com/userscripts
// @author                    RunningCheese
// @version                   1.7.12
// @match                     https://www.zhihu.com/
// @match                     https://www.zhihu.com/follow
// @match                     https://www.zhihu.com/question/*
// @match                     https://www.zhihu.com/people/*
// @match                     https://www.zhihu.com/search*
// @match                     https://www.zhihu.com/zvideo/*
// @match                     https://www.zhihu.com/pin/*
// @match                     https://zhuanlan.zhihu.com/*
// @run-at                    document-end
// @icon                      https://static.zhihu.com/heifetz/favicon.ico
// @require                   https://cdnjs.cloudflare.com/ajax/libs/jszip/3.9.1/jszip.min.js
// @require                   https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js
// @license                   MIT
// @downloadURL https://update.greasyfork.org/scripts/582976/Zhihu%20%E7%9F%A5%E4%B9%8E%E6%B5%8F%E8%A7%88%E5%8A%A9%E6%89%8B.user.js
// @updateURL https://update.greasyfork.org/scripts/582976/Zhihu%20%E7%9F%A5%E4%B9%8E%E6%B5%8F%E8%A7%88%E5%8A%A9%E6%89%8B.meta.js
// ==/UserScript==



(function() {
    'use strict';

    // 主题蓝：按钮、弹窗统一使用
    const ACCENT = '#1772F6';

    // ==================== 图片去水印 ====================
    function removeWatermark() {
        const images = document.querySelectorAll('img[data-original-token]');
        images.forEach(img => {
            const newToken = img.dataset.originalToken;
            const newSrc = img.src.replace(/v2-[a-f0-9]+(?=_)/, newToken);
            if (newSrc !== img.src) {
                img.src = newSrc;
            }
            // 同步更新原图属性（去水印 + 去掉尺寸后缀），保证点击放大时显示最大分辨率原图
            for (const attr of ['data-original', 'data-actualsrc']) {
                const v = img.getAttribute(attr);
                if (v) img.setAttribute(attr, v.replace(/v2-[a-f0-9]+/, newToken).replace(/_\d+w(?=\.\w+)/, ''));
            }
        });
    }
    removeWatermark();

    // 内容渲染完成即注入按钮，无需等待定时器或滚动
    let injectTimer = null;
    function scheduleInject() {
        if (injectTimer) return;
        injectTimer = setTimeout(() => {
            injectTimer = null;
            injectButtons();
            injectZvideoButton();
            fitWrapLeft();
            hideHeaderExtras();
            moveAnswerTime();
        }, 50);
    }

    const watermarkObserver = new MutationObserver(() => {
        removeWatermark();
        scheduleInject();
    });
    watermarkObserver.observe(document.body, { childList: true, subtree: true });

    // ==================== 点击图片放大时使用原图 ====================
    // 知乎放大图片默认使用带尺寸后缀的 src（如 _1440w），点击时在灯箱打开前替换为原图地址
    document.addEventListener('click', (e) => {
        const img = e.target.closest('img');
        if (!img || !img.src) return;
        const orig = img.getAttribute('data-actualsrc') || img.getAttribute('data-original');
        const target = orig || img.src.replace(/_\d+w(?=\.\w+)/, '');
        if (target && target !== img.src) img.src = target;
    }, true);

    // ==================== 文件保存 ====================
    function saveAs(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 40000);
    }

    // ==================== Toast 提示 ====================
    const toasts = [], TH = 60;
    const initToastStyle = () => {
        if (document.getElementById('toast-s')) return;
        const s = document.createElement('style');
        s.id = 'toast-s';
        s.textContent = '.zh-toast{position:fixed;top:30px;left:50%;background:#1F75EE;color:#fff;padding:14px 24px;border-radius:10px;font-size:14px;box-shadow:0 2px 12px rgba(0,0,0,.15);z-index:9999;pointer-events:none;opacity:0;transition:transform .3s}';
        document.head.appendChild(s);
    };

    function showToast(msg, dur = 1500) {
        initToastStyle();
        const t = document.createElement('div');
        t.className = 'zh-toast';
        t.textContent = msg;
        t.style.transform = `translate(-50%,${toasts.length*TH}px)`;
        document.body.appendChild(t);
        toasts.push(t);
        requestAnimationFrame(() => { t.style.opacity = '1'; });
        setTimeout(() => {
            t.style.opacity = '0';
            setTimeout(() => {
                t.remove();
                const i = toasts.indexOf(t);
                if (i > -1) {
                    toasts.splice(i, 1);
                    toasts.forEach((tt, j) => tt.style.transform = `translate(-50%,${j*TH}px)`);
                }
            }, 500);
        }, dur);
    }

    // ==================== 知乎内容提取 ====================
    const T = {
        H2: 1, H3: 2, HR: 3, Text: 4, Blockquote: 5,
        Figure: 6, Code: 7, UList: 8, Olist: 9, Table: 10,
        PlainText: 11, Bold: 12, Italic: 13, BR: 14, InlineLink: 15, InlineCode: 16, Math: 17
    };

    function zhihuLink(link) {
        try {
            const u = new URL(link);
            if (u.hostname === 'link.zhihu.com') return decodeURIComponent(u.searchParams.get('target'));
            if (link.includes('#')) return '#' + link.split('#')[1];
            return link;
        } catch (e) { return link; }
    }

    function tokenizeInline(node) {
        if (typeof node === 'string') return [{ type: T.PlainText, text: node.replace(/\t/g,'').replace(/^\s{2,}/,'') }];
        let children = Array.from(node.childNodes || []);
        try { if (children.length === 1 && children[0].tagName?.toLowerCase() === 'p') children = Array.from(children[0].childNodes); } catch (e) {}
        const res = [];
        for (const c of children) {
            if (c.nodeType === Node.TEXT_NODE) {
                res.push({ type: T.PlainText, text: c.textContent.replace(/\u200B/g,'').replace(/\t/g,'').replace(/^\s{2,}/,'') });
            } else {
                const el = c;
                switch (el.tagName.toLowerCase()) {
                    case 'b': res.push({ type: T.Bold, content: tokenizeInline(el) }); break;
                    case 'i': res.push({ type: T.Italic, content: tokenizeInline(el) }); break;
                    case 'br': res.push({ type: T.BR }); break;
                    case 'code': res.push({ type: T.InlineCode, content: el.innerText }); break;
                    case 'span':
                        try {
                            if (el.classList.contains('ztext-math')) {
                                const ct = el.getAttribute('data-tex')?.trim() || '';
                                res.push({ type: T.Math, content: ct, display: ct.includes('\\tag') });
                            } else { res.push({ type: T.PlainText, text: el.innerText }); }
                        } catch (e) { res.push({ type: T.PlainText, text: el.innerText }); }
                        break;
                    case 'a':
                        if (el.href?.startsWith('https://zhida.zhihu.com/search')) res.push({ type: T.PlainText, text: el.innerText });
                        else res.push({ type: T.InlineLink, text: el.textContent, href: zhihuLink(el.href) });
                        break;
                    default: res.push({ type: T.PlainText, text: c.textContent.replace(/\u200B/g,'').replace(/\t/g,'').replace(/^\s{2,}/,'') });
                }
            }
        }
        return res;
    }

    function lexer(input) {
        const tokens = [];
        for (const node of input) {
            const tag = node.nodeName.toLowerCase();
            switch (tag) {
                case 'h2': tokens.push({ type: T.H2, text: node.textContent }); break;
                case 'h3': tokens.push({ type: T.H3, text: node.textContent }); break;
                case 'div':
                    if (node.classList.contains('highlight')) tokens.push({ type: T.Code, content: node.textContent, language: node.querySelector('pre > code').classList.value.slice(9) });
                    else if (node.classList.contains('RichText-LinkCardContainer')) tokens.push({ type: T.Text, content: tokenizeInline(node) });
                    break;
                case 'blockquote': tokens.push({ type: T.Blockquote, content: tokenizeInline(node) }); break;
                case 'figure': {
                    const img = node.querySelector('img');
                    if (img) {
                        const src = img.getAttribute('data-actualsrc') || img.getAttribute('data-original') || img.src;
                        if (src) tokens.push({ type: T.Figure, src });
                    }
                    const cap = node.querySelector('figcaption');
                    if (cap) tokens.push({ type: T.Text, content: [{ type: T.Italic, content: tokenizeInline(cap) }] });
                    break;
                }
                case 'ul': tokens.push({ type: T.UList, content: Array.from(node.querySelectorAll('li')).map(li => tokenizeInline(li)) }); break;
                case 'ol': tokens.push({ type: T.Olist, content: Array.from(node.querySelectorAll('li')).map(li => tokenizeInline(li)) }); break;
                case 'p':
                    if (!node.classList.contains('ztext-empty-paragraph') && node.textContent.length)
                        tokens.push({ type: T.Text, content: tokenizeInline(node) });
                    break;
                case 'hr': tokens.push({ type: T.HR }); break;
                case 'table': {
                    const rows = Array.from(node.rows).map(r => Array.from(r.cells).map(c => c.textContent.trim()));
                    tokens.push({ type: T.Table, content: rows });
                    break;
                }
            }
        }
        return tokens;
    }

    function renderRich(input, joint = '') {
        let res = '';
        for (const el of input) {
            switch (el.type) {
                case T.Bold: res += `**${renderRich(el.content)}** `; break;
                case T.Italic: res += `*${renderRich(el.content)}*`; break;
                case T.InlineLink: res += `[${el.text}](${el.href})`; break;
                case T.PlainText: res += el.text; break;
                case T.BR: res += '\n' + joint; break;
                case T.InlineCode: res += `\`${el.content}\``; break;
                case T.Math: res += el.display ? `\n\n$$\n${el.content}\n$$\n\n` : `$${el.content}$`; break;
            }
        }
        return joint + res;
    }

    function parser(input) {
        const out = [];
        for (const token of input) {
            switch (token.type) {
                case T.H2: out.push(`## ${token.text}`); break;
                case T.H3: out.push(`### ${token.text}`); break;
                case T.HR: out.push('\n---\n'); break;
                case T.Text: out.push(renderRich(token.content)); break;
                case T.Blockquote:
                    const ql = renderRich(token.content, '> ').replace(/\n/g, '\n> \n');
                    out.push(ql.startsWith('> ') ? ql : '> ' + ql);
                    break;
                case T.Figure: out.push(`![图片](${token.src})`); break;
                case T.UList: out.push(token.content.map(item => `- ${renderRich(item, '  ').trim()}`).join('\n')); break;
                case T.Olist: out.push(token.content.map((item, i) => `${i + 1}. ${renderRich(item, '   ').trim()}`).join('\n')); break;
                case T.Code: out.push(`\`\`\`${token.language || ''}\n${token.content}${token.content.endsWith('\n') ? '' : '\n'}\`\`\``); break;
                case T.Table: {
                    const rs = token.content, cols = rs[0].length;
                    const ws = Array(cols).fill(0);
                    rs.forEach(r => r.forEach((c, i) => { if (c.length > ws[i]) ws[i] = c.length; }));
                    const rr = r => '| ' + r.map((c, i) => c.padEnd(ws[i])).join(' | ') + ' |';
                    out.push(rr(rs[0]), '| ' + ws.map(w => '-'.repeat(w)).join(' | ') + ' |');
                    for (let i = 1; i < rs.length; i++) out.push(rr(rs[i]));
                    break;
                }
            }
        }
        return out;
    }

    function getPageTitle() {
        // 先尝试 document.title，去掉 - 知乎 后缀
        let title = document.title.replace(/ - 知乎$/, '').trim();
        // 去掉标签页标题里的未读私信前缀，如“(83 封私信 - 5 条消息) ”
        title = title.replace(/^[(（][^()（）]*(?:私信|消息)[^()（）]*[)）]\s*/, '');
        // 去掉末尾的时间
        title = title.replace(/[\/\-\s|]+\d{4}[\/\-年]?\s*\d{1,2}[\/\-月]?\s*\d{1,2}日?\s*$/, '').trim();
        if (title && title !== '无标题') return title;

        // 回退：尝试从 meta 或 h1 获取
        const meta = document.querySelector('meta[itemprop="name"]')?.content;
        if (meta) return meta;

        const p = location.pathname;
        if (location.hostname === 'zhuanlan.zhihu.com') {
            return document.querySelector('h1.Post-Title')?.textContent || '无标题';
        }
        if (p.includes('/answer') || p.includes('/question')) {
            const qMeta = document.querySelector('.QuestionPage meta[itemprop="name"]')?.content
                || document.querySelector('.QuestionHeader-title')?.textContent;
            if (qMeta) return qMeta;
        }
        return title || '无标题';
    }

    function getZhihuAuthor(dom) {
        const contentItem = dom.closest('.ContentItem') || dom.closest('.Post-Main');
        if (!contentItem) return '';
        const authorEl = contentItem.querySelector('.AuthorInfo-name .UserLink-link')
            || contentItem.querySelector('.UserLink-link')
            || contentItem.querySelector('.Post-Author .UserLink-link');
        return authorEl?.textContent || '';
    }

    function buildMarkdown(dom) {
        const title = getPageTitle();
        const author = getZhihuAuthor(dom);
        const tokens = lexer(dom.childNodes);
        const md = parser(tokens);

        let text = '';
        text += '---\n';
        if (title) text += '标题：' + title + '\n';
        if (author) text += '作者：' + author + '\n';
        text += '链接：' + location.href + '\n---\n\n\n';
        text += md.join('\n\n');
        return text;
    }

    // 文件名与思源文档名共用：清洗非法字符、压缩空白、限制长度
    function safeName(name, max = 96) {
        const s = String(name || '')
            .replace(/[\\/:*?"<>|\r\n\t]/g, '-')
            .replace(/\s+/g, ' ')
            .replace(/^[.\s-]+|[.\s]+$/g, '')
            .slice(0, max)
            .trim();
        return s || '无标题';
    }

    function getFilename(dom) {
        return safeName(getPageTitle() + '_' + getZhihuAuthor(dom), 128);
    }

    // ==================== 图片保存 ====================
    function extractImages(dom) {
        const urls = [];
        for (const img of dom.querySelectorAll('img')) {
            const src = img.getAttribute('data-actualsrc') || img.getAttribute('data-original') || img.currentSrc || img.src;
            if (!src || !/^https?:\/\//i.test(src)) continue;
            // 排除头像、表情、图标等非正文图片
            const cls = `${img.className} ${img.parentElement?.className || ''}`;
            if (/avatar|emotion|emoji|icon|badge|logo/i.test(cls)) continue;
            const w = img.naturalWidth || img.width;
            if (w && w < 100) continue;
            if (!urls.includes(src)) urls.push(src);
        }
        return urls;
    }

    async function downloadImage(url) {
        try {
            const resp = await fetch(url);
            if (!resp.ok) return null;
            return await resp.blob();
        } catch (e) {
            return null;
        }
    }

    // 图片选择窗口：默认全选，点击“保存选中”后才开始下载
    function showImagePicker(urls, onConfirm) {
        document.getElementById('zh-img-picker')?.remove();

        const btnCss = 'padding:7px 15px;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;';
        const el = (tag, css, parent) => {
            const n = document.createElement(tag);
            if (css) n.style.cssText = css;
            if (parent) parent.appendChild(n);
            return n;
        };

        const overlay = el('div', 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:1000000001;display:flex;align-items:center;justify-content:center;');
        overlay.id = 'zh-img-picker';
        const box = el('div', 'background:#fff;border-radius:12px;width:90vw;max-width:560px;height:80vh;display:flex;flex-direction:column;box-shadow:0 8px 32px rgba(0,0,0,.3);', overlay);

        const header = el('div', 'display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid #eee;flex-shrink:0;', box);
        el('span', 'font-size:15px;font-weight:bold;color:#333;', header).textContent = `选择要保存的图片（共 ${urls.length} 张）`;
        const closeBtn = el('span', 'font-size:20px;cursor:pointer;color:#999;padding:0 4px;line-height:1;', header);
        closeBtn.textContent = '✕';

        const grid = el('div', 'flex:1 1 0;overflow-y:auto;padding:14px 20px;min-height:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));grid-auto-rows:min-content;gap:12px;align-content:start;', box);

        const cards = [], checks = [];
        urls.forEach((url, i) => {
            const card = el('div', `position:relative;border-radius:8px;overflow:hidden;cursor:pointer;border:2px solid ${ACCENT};background:#fff;display:flex;flex-direction:column;`, grid);
            const thumb = el('div', 'position:relative;width:100%;aspect-ratio:1;overflow:hidden;background:#f5f5f5;', card);
            const img = el('img', 'width:100%;height:100%;object-fit:cover;display:block;', thumb);
            img.loading = 'lazy';
            img.onerror = () => { img.style.visibility = 'hidden'; };
            img.src = url;

            const cb = el('input', `position:absolute;top:6px;right:6px;width:20px;height:20px;cursor:pointer;accent-color:${ACCENT};z-index:2;margin:0;`, thumb);
            cb.type = 'checkbox';
            cb.checked = true;

            el('span', 'display:block;text-align:center;padding:6px 4px;font-size:12px;color:#666;user-select:none;flex-shrink:0;', card).textContent = `图片 ${i + 1}`;

            cards.push(card);
            checks.push(cb);

            card.addEventListener('click', (e) => {
                if (e.target !== cb) { cb.checked = !cb.checked; refresh(); }
            });
            cb.addEventListener('change', () => refresh());
        });

        const footer = el('div', 'display:flex;align-items:center;justify-content:space-between;padding:12px 20px;border-top:1px solid #eee;gap:10px;flex-shrink:0;', box);
        const left = el('div', 'display:flex;gap:8px;', footer);
        const allBtn = el('button', btnCss + 'background:#f0f0f0;color:#333;', left);
        allBtn.textContent = '全选';
        allBtn.onclick = () => { checks.forEach(cb => cb.checked = true); refresh(); };
        const invertBtn = el('button', btnCss + 'background:#f0f0f0;color:#333;', left);
        invertBtn.textContent = '反选';
        invertBtn.onclick = () => { checks.forEach(cb => cb.checked = !cb.checked); refresh(); };

        const right = el('div', 'display:flex;gap:8px;', footer);
        const cancelBtn = el('button', btnCss + 'background:#f0f0f0;color:#333;', right);
        cancelBtn.textContent = '取消';
        const confirmBtn = el('button', `background:${ACCENT};color:#fff;` + btnCss, right);

        const close = () => overlay.remove();
        const refresh = () => {
            checks.forEach((cb, i) => { cards[i].style.borderColor = cb.checked ? ACCENT : '#ddd'; });
            const n = checks.filter(cb => cb.checked).length;
            confirmBtn.textContent = `保存选中 (${n})`;
            confirmBtn.disabled = n === 0;
            confirmBtn.style.opacity = n === 0 ? '0.45' : '1';
        };

        closeBtn.onclick = close;
        cancelBtn.onclick = close;
        confirmBtn.onclick = () => {
            const selected = urls.filter((_, i) => checks[i].checked);
            if (!selected.length) return;
            close();
            onConfirm(selected);
        };
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

        document.body.appendChild(overlay);
        refresh();
    }

    async function saveImages(dom, urls = extractImages(dom)) {
        if (urls.length === 0) {
            showToast('ⓘ 未找到图片');
            return;
        }
        showToast(`正在下载 ${urls.length} 张图片...`);
        const results = [];
        for (let i = 0; i < urls.length; i++) {
            const blob = await downloadImage(urls[i]);
            if (blob) {
                const ext = urls[i].match(/\.(\w+)(?:\?|$)/)?.[1] || 'jpg';
                results.push({ name: `${i + 1}.${ext}`, blob });
            }
        }
        if (results.length === 0) {
            showToast('图片下载失败');
            return;
        }
        try {
            if (typeof JSZip === 'undefined') {
                showToast('JSZip 未加载，无法打包');
                return;
            }
            const zip = new JSZip();
            for (const r of results) {
                zip.file(r.name, r.blob);
            }
            const content = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
            const filename = getFilename(dom).replace(/\.md$/, '') + '_images.zip';
            saveAs(content, filename);
        } catch (e) {
            console.error(e);
            showToast('打包图片失败');
        }
    }

    // ==================== 视频下载 ====================
    function isZvideoPage() {
        return /^https:\/\/www\.zhihu\.com\/zvideo\/\d+/.test(location.href);
    }

    function getVideoUrl() {
        // 优先从 video 标签获取
        const video = document.querySelector('video');
        if (video && video.src) return video.src;

        // 回退：从 __INITIAL_STATE__ 获取
        try {
            const state = window.__INITIAL_STATE__;
            if (state?.zvideo?.videoInfo) {
                const vd = state.zvideo.videoInfo;
                // 取最高清晰度
                const playlist = vd.playlist;
                if (playlist) {
                    const hd = playlist['HD'] || playlist['SD'] || playlist['LD'];
                    if (hd?.playUrl) return hd.playUrl;
                }
            }
        } catch (e) {}

        // 再回退：video source 标签
        const source = document.querySelector('video source');
        if (source && source.src) return source.src;

        return null;
    }

    async function downloadVideo() {
        const videoUrl = getVideoUrl();
        if (!videoUrl) {
            showToast('ⓘ 未找到视频');
            return;
        }
        showToast('正在下载视频...');
        try {
            const resp = await fetch(videoUrl);
            if (!resp.ok) {
                showToast('视频下载失败');
                return;
            }
            const blob = await resp.blob();
            const title = getPageTitle().replace(/[?\/\\<>"*\|\:]/g, '-').slice(0, 64) || 'video';
            saveAs(blob, title + '.mp4');
        } catch (e) {
            console.error(e);
            showToast('视频下载失败');
        }
    }

    function injectZvideoButton() {
        if (!isZvideoPage()) return;
        if (document.querySelector('.zh-video-btn')) return;

        const VideoSVG = '<svg width="14" height="14" viewBox="0 0 14 14"><path fill="currentColor" fill-rule="evenodd" d="M7 14A7 7 0 1 0 7 0a7 7 0 0 0 0 14m3.146-5.69l-2.793 2.793a.5.5 0 0 1-.707 0L3.854 8.31a.5.5 0 0 1 .353-.853H6V3.75a1 1 0 0 1 2 0v3.707h1.793a.5.5 0 0 1 .353.853" clip-rule="evenodd"/></svg>';

        const btn = document.createElement('button');
        btn.className = 'zh-icon-btn zh-video-btn';
        btn.title = '下载视频';
        btn.style.cssText = 'position:fixed;top:100px;left:20%;z-index:9999;width:32px;height:32px;';
        btn.innerHTML = VideoSVG;

        btn.addEventListener('click', throttle(async () => {
            try {
                await downloadVideo();
                flash(btn, VideoSVG, true);
            } catch (e) {
                flash(btn, VideoSVG, false);
            }
        }));

        document.body.appendChild(btn);
    }

    // ==================== 思源笔记同步 ====================
    // 依赖思源内核 HTTP API（默认 http://127.0.0.1:6806），内核允许跨域，可直接请求
    const SIYUAN_BASE = 'http://127.0.0.1:6806';
    const SY_CFG_KEY = 'zh-siyuan-cfg';

    function syCfgLoad() {
        const def = { token: '', notebook: '', parent: '知乎' };
        try { return Object.assign(def, JSON.parse(localStorage.getItem(SY_CFG_KEY) || '{}')); }
        catch (e) { return def; }
    }

    function syCfgSave(cfg) {
        try { localStorage.setItem(SY_CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
    }

    async function syApi(apiPath, body, cfg) {
        const c = cfg || syCfgLoad();
        const headers = { 'Content-Type': 'application/json' };
        if (c.token) headers.Authorization = 'Token ' + c.token;
        const resp = await fetch(SIYUAN_BASE + apiPath, { method: 'POST', headers, body: JSON.stringify(body || {}) });
        if (resp.status === 401) {
            // 思源对跨站请求一律拒绝，唯一凭据是 API token
            let msg = '';
            try { msg = (await resp.json()).msg || ''; } catch (e) {}
            throw new Error(/跨站/.test(msg) ? '未填写 API token（思源 → 设置 → 关于）' : 'API token 不正确');
        }
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const data = await resp.json();
        if (data.code !== 0) throw new Error(data.msg || ('错误码 ' + data.code));
        return data.data;
    }

    function syErrMsg(err) {
        const m = String((err && err.message) || err || '');
        if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '未连接到思源，请确认思源桌面端已启动';
        return /token/i.test(m) ? m : '发送失败：' + m;
    }

    // 知乎重渲染后，注入时拿到的 rt / 容器可能已失效或仍是空壳，
    // 这里从按钮所在的实时容器里重新挑一个真正有内容的 RichText
    function pickContentNode(rt, container) {
        const filled = n => !!(n && n.querySelector && n.querySelector('p, h2, h3, h4, blockquote, figure, li, pre, table'));
        if (rt && rt.isConnected && filled(rt)) return rt;
        const scopes = [];
        if (container) scopes.push(...container.querySelectorAll('.RichText'), container);
        for (const n of scopes) if (filled(n)) return n;
        if (rt && rt.childNodes && rt.childNodes.length) return rt;
        return container || rt;
    }

    function buildSiyuanMarkdown(dom) {
        const meta = [];
        const author = getZhihuAuthor(dom);
        if (author) meta.push('作者：' + author);
        meta.push('原文：' + location.href);
        let body = parser(lexer(dom.childNodes)).join('\n\n').trim();
        if (!body) body = String(dom.innerText || '').trim();
        return { text: `> ${meta.join('　｜　')}\n\n${body}`, empty: !body };
    }

    async function sendToSiyuan(dom) {
        const cfg = syCfgLoad();
        if (!cfg.token || !cfg.notebook) {
            openSiyuanSettings(cfg.token ? '请先选择要保存到的笔记本' : '首次使用请填写思源 API token');
            return null;
        }

        const built = buildSiyuanMarkdown(dom);
        if (built.empty) throw new Error('未获取到正文内容，请刷新页面后重试');

        const parent = String(cfg.parent || '').trim().replace(/^\/+|\/+$/g, '');
        let path = (parent ? '/' + parent : '') + '/' + safeName(getPageTitle());

        // 同名文档已存在时追加时间，避免重复发送产生同名文档
        try {
            const ids = await syApi('/api/filetree/getIDsByHPath', { notebook: cfg.notebook, path });
            if (ids && ids.length) {
                const d = new Date();
                const pad = n => String(n).padStart(2, '0');
                path += ` ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}-${pad(d.getMinutes())}`;
            }
        } catch (e) { /* 查询失败时直接创建 */ }

        await syApi('/api/filetree/createDocWithMd', {
            notebook: cfg.notebook,
            path,
            markdown: built.text,
        });
        return path;
    }

    function openSiyuanSettings(hint) {
        document.getElementById('zh-sy-set')?.remove();
        const cfg = syCfgLoad();

        const overlay = document.createElement('div');
        overlay.id = 'zh-sy-set';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:1000000001;display:flex;align-items:center;justify-content:center;';
        const box = document.createElement('div');
        box.style.cssText = 'background:#fff;border-radius:12px;width:90vw;max-width:440px;box-shadow:0 8px 32px rgba(0,0,0,.3);font-size:14px;color:#333;';
        overlay.appendChild(box);

        const label = 'margin-bottom:6px;color:#666;font-size:13px;';
        const input = 'width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #ddd;border-radius:6px;font-size:14px;color:#333;background:#fff;';
        box.innerHTML = `
            <div style="padding:16px 20px;border-bottom:1px solid #eee;font-size:15px;font-weight:bold;">同步到思源笔记</div>
            <div style="padding:16px 20px 14px;">
                ${hint ? `<div style="color:#d9534f;font-size:13px;margin-bottom:10px;">${hint}</div>` : ''}
                <div style="${label}">笔记本</div>
                <select id="zh-sy-nb" style="${input}"><option value="">读取中…</option></select>
                <div style="${label}margin-top:12px;">父文档路径（留空则保存到笔记本根目录）</div>
                <input id="zh-sy-parent" type="text" placeholder="知乎" style="${input}">
                <div style="${label}margin-top:12px;">API token（思源 → 设置 → 关于 → 复制 API token）</div>
                <input id="zh-sy-token" type="password" placeholder="必填，用于跨站调用思源接口" style="${input}">
                <div id="zh-sy-status" style="color:#999;font-size:12px;line-height:1.6;margin-top:10px;min-height:18px;"></div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 20px;border-top:1px solid #eee;">
                <button id="zh-sy-test" style="padding:7px 14px;border:1px solid #ddd;background:#fff;border-radius:6px;cursor:pointer;font-size:13px;">测试连接</button>
                <div style="display:flex;gap:8px;">
                    <button id="zh-sy-cancel" style="padding:7px 14px;border:none;background:#f0f0f0;border-radius:6px;cursor:pointer;font-size:13px;">取消</button>
                    <button id="zh-sy-ok" style="padding:7px 14px;border:none;background:${ACCENT};color:#fff;border-radius:6px;cursor:pointer;font-size:13px;">保存</button>
                </div>
            </div>`;

        const sel = box.querySelector('#zh-sy-nb');
        const parentEl = box.querySelector('#zh-sy-parent');
        const tokenEl = box.querySelector('#zh-sy-token');
        const status = box.querySelector('#zh-sy-status');
        parentEl.value = cfg.parent || '';
        tokenEl.value = cfg.token || '';

        const loadNotebooks = async () => {
            try {
                const data = await syApi('/api/notebook/lsNotebooks', {}, { token: tokenEl.value.trim() });
                const list = (data.notebooks || []).filter(n => !n.closed);
                sel.innerHTML = list.length
                    ? list.map(n => `<option value="${n.id}">${n.name}</option>`).join('')
                    : '<option value="">（没有打开的笔记本）</option>';
                if (list.some(n => n.id === cfg.notebook)) sel.value = cfg.notebook;
                status.textContent = '已连接思源，共 ' + list.length + ' 个笔记本';
            } catch (e) {
                sel.innerHTML = '<option value="">未连接</option>';
                status.textContent = syErrMsg(e) + '（http://127.0.0.1:6806）';
            }
        };
        loadNotebooks();

        box.querySelector('#zh-sy-test').onclick = async () => {
            status.textContent = '测试中…';
            try {
                const v = await syApi('/api/system/version', {}, { token: tokenEl.value.trim() });
                status.textContent = '连接成功，思源版本 ' + v;
            } catch (e) {
                status.textContent = syErrMsg(e);
            }
        };
        box.querySelector('#zh-sy-ok').onclick = () => {
            syCfgSave({ token: tokenEl.value.trim(), notebook: sel.value || '', parent: parentEl.value.trim() });
            overlay.remove();
            showToast('思源设置已保存');
        };
        box.querySelector('#zh-sy-cancel').onclick = () => overlay.remove();
        overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

        document.body.appendChild(overlay);
    }

    // ==================== 按钮注入 ====================
    function throttle(fn, delay = 2000) {
        let flag = true;
        return function(...args) {
            if (flag) {
                flag = false;
                setTimeout(() => { flag = true; }, delay);
                return fn.apply(this, args);
            }
        };
    }

    // 按钮执行后的临时反馈：显示 OK / !，1.5s 后恢复图标
    function flash(btn, icon, ok) {
        btn.innerHTML = ok ? 'OK' : '!';
        setTimeout(() => { btn.innerHTML = icon; }, 1500);
    }

    // ==================== 文章截图 ====================
    const PAGE = { FEED:'feed', QUESTION:'question', ARTICLE:'article' };
    const BTN_FOLLOW = 'button.Button.FollowButton, button.FollowButton';
    const ATTR_SHOT = 'zh-shot';

    const loadImg = url => new Promise((ok, no) => {
        const I = new Image(); I.onload = () => ok(I); I.onerror = no; I.src = url;
    });

    function trimEdge(I) {
        const W = I.width, H = I.height;
        const C = document.createElement('canvas');
        C.width = W; C.height = H;
        const G = C.getContext('2d');
        G.drawImage(I, 0, 0);
        const P = G.getImageData(0, 0, W, H).data;
        const blank = (x, y) => { const i = (y * W + x) << 2; return P[i + 3] < 8 || (P[i] > 245 && P[i + 1] > 245 && P[i + 2] > 245); };
        let T = 0, B = H - 1, L = 0, R = W - 1, ok = false;
        top: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!blank(x, y)) { T = y; ok = true; break top; }
        if (!ok) return { left:0, top:0, width:W, height:H };
        bot: for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) if (!blank(x, y)) { B = y; break bot; }
        lef: for (let x = 0; x < W; x++) for (let y = T; y <= B; y++) if (!blank(x, y)) { L = x; break lef; }
        rig: for (let x = W - 1; x >= 0; x--) for (let y = T; y <= B; y++) if (!blank(x, y)) { R = x; break rig; }
        return { left:L, top:T, width: R - L + 1, height: B - T + 1 };
    }

    const getPage = () => {
        const H = location.hostname, P = location.pathname;
        if (H === 'zhuanlan.zhihu.com' && /^\/p\/\d+/.test(P)) return PAGE.ARTICLE;
        if (/^\/question\/\d+/.test(P)) return PAGE.QUESTION;
        return PAGE.FEED;
    };

    function findCard(rt) {
        return rt.closest('.ContentItem') || rt.closest('.List-item') || rt.closest('.Post-Main') || rt;
    }

    function findRemov(card) {
        const set = new Set(card.querySelectorAll(BTN_FOLLOW));
        const page = getPage();
        if (page === PAGE.FEED) card.querySelectorAll('.FeedSource-firstline').forEach(n => set.add(n));
        if (page === PAGE.ARTICLE) {
            for (const n of card.children) {
                if (n.tagName === 'DIV' && /\bcss-\S+/.test(n.className)) set.add(n);
            }
        }
        return [...set].filter(n => n.parentNode);
    }

    function hideNodes(nodes) {
        const undo = [];
        for (const n of nodes) {
            const m = document.createComment('zh-cap');
            n.replaceWith(m);
            undo.push(() => m.replaceWith(n));
        }
        return () => undo.forEach(fn => fn());
    }

    const dataUri = url => fetch(url, { mode:'cors' })
        .then(r => r.blob())
        .then(b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }));

    async function safeImgs(el) {
        const undo = [], jobs = [];
        for (const n of [el, ...el.querySelectorAll('*')]) {
            if (/^(IMG|SOURCE|VIDEO|image)$/i.test(n.tagName) && n.src && !n.src.startsWith('data:')) {
                const orig = n.src;
                undo.push(() => n.src = orig);
                jobs.push(dataUri(orig).then(u => n.src = u).catch(() => {}));
            }
            const bg = getComputedStyle(n).backgroundImage;
            if (bg && bg !== 'none') {
                const re = /url\(\s*["']?\s*(https?:\/\/[^"'\s)]+)\s*["']?\s*\)/gi;
                const urls = [...bg.matchAll(re)].map(m => m[1]);
                if (urls.length) {
                    const orig = n.style.backgroundImage;
                    undo.push(() => n.style.backgroundImage = orig);
                    jobs.push(
                        Promise.all(urls.map(u => dataUri(u).then(d => [u, d]).catch(() => [u, u])))
                            .then(pairs => { let v = bg; for (const [f, t] of pairs) v = v.replace(f, t); n.style.backgroundImage = v; })
                    );
                }
            }
        }
        await Promise.all(jobs);
        return () => undo.forEach(fn => fn());
    }

    // 截图前临时归一化定位，避免 sticky/fixed 元素在克隆渲染时吸附错位（如点赞栏）
    function neutralizeLayout(el) {
        const undo = [];
        for (const n of [el, ...el.querySelectorAll('*')]) {
            if (!(n instanceof HTMLElement)) continue;
            const pos = getComputedStyle(n).position;
            if (pos === 'sticky' || pos === 'fixed') {
                const inline = n.style.cssText;
                n.style.position = 'relative';
                if (pos === 'fixed') n.style.top = n.style.right = n.style.bottom = n.style.left = 'auto';
                undo.push(() => n.style.cssText = inline);
            }
        }
        return () => undo.forEach(fn => fn());
    }

    // 截图期间冻结动画/过渡，避免捕捉到中间帧导致元素错位
    function freezeAnimations(el) {
        const mark = 'zh-anim-freeze';
        el.classList.add(mark);
        const s = document.createElement('style');
        s.textContent = `.${mark},.${mark} *{animation:none!important;transition:none!important;}`;
        document.head.appendChild(s);
        return () => { s.remove(); el.classList.remove(mark); };
    }

    // 1x1 透明 PNG：个别图片无法转 dataURI 时占位，避免整张截图失败
    const IMG_PLACEHOLDER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    async function capture(el, shouldTrim) {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) throw new Error('截图为空');
        const restoreImgs = await safeImgs(el);
        const restoreLayout = neutralizeLayout(el);
        const restoreAnim = freezeAnimations(el);
        try {
            const base = {
                backgroundColor:'#ffffff', skipFonts:true,
                imagePlaceholder: IMG_PLACEHOLDER,
                filter: node => {
                    if (!node) return true;
                    if (node.nodeType !== 1) return true;
                    if (node.hasAttribute?.(ATTR_SHOT)) return false;
                    if (node.closest?.(`[${ATTR_SHOT}]`)) return false;
                    return node.tagName?.toLowerCase() !== 'noscript';
                },
            };
            // 长图在 3 倍渲染下容易超出画布上限，失败时逐步降倍重试
            let uri = '', err = null;
            for (const ratio of [3, 2, 1]) {
                try { uri = await htmlToImage.toPng(el, { ...base, pixelRatio: ratio }); } catch (e) { err = e; }
                if (uri && uri.length > 1000) break;
            }
            if (!uri || uri.length <= 1000) {
                try { uri = await htmlToImage.toSvg(el, base); } catch (e) { err = e; }
            }
            if (!uri || uri.length <= 1000) throw err || new Error('渲染结果为空');

            let I;
            try { I = await loadImg(uri); }
            catch (e) {
                uri = await htmlToImage.toSvg(el, base);
                I = await loadImg(uri);
            }
            if (!I.width || !I.height) throw new Error('截图为空');
            let box = { left:0, top:0, width:I.width, height:I.height };
            if (shouldTrim !== false) {
                const T = document.createElement('canvas');
                T.width = I.width; T.height = I.height;
                T.getContext('2d').drawImage(I, 0, 0);
                try { T.getContext('2d').getImageData(0, 0, 1, 1); box = trimEdge(I); } catch (_) {}
            }
            if (!box.width || !box.height) box = { left:0, top:0, width:I.width, height:I.height };
            const C = document.createElement('canvas');
            C.width = box.width; C.height = box.height;
            C.getContext('2d').drawImage(I, box.left, box.top, box.width, box.height, 0, 0, box.width, box.height);
            return { source:C, width:box.width, height:box.height };
        } finally { restoreAnim(); restoreLayout(); restoreImgs(); }
    }

    async function collect(card) {
        const assets = [];
        if (getPage() === PAGE.QUESTION) {
            const titleEl = document.querySelector('h1.QuestionHeader-title');
            const cardW = card.getBoundingClientRect().width;
            if (titleEl && cardW > 0) {
                const stub = document.createElement('div');
                stub.style.cssText = [
                    `width:${cardW}px`,
                    'padding:12px 0 8px 0;font-size:22px;font-weight:600;color:#121212;line-height:1.5',
                    'white-space:normal;word-wrap:break-word;background:#fff',
                    'font-family:-apple-system,BlinkMacSystemFont,Helvetica Neue,PingFang SC,Microsoft YaHei,Source Han Sans SC,Noto Sans CJK SC,WenQuanYi Micro Hei,sans-serif',
                ].join(';');
                stub.innerText = titleEl.innerText || titleEl.textContent;
                const wrap = document.createElement('div');
                wrap.style.cssText = 'position:fixed;left:-9999px;top:-9999px;z-index:-1';
                wrap.appendChild(stub);
                document.body.appendChild(wrap);
                try { assets.push(await capture(stub, false)); }
                catch (e) { console.warn('[截图] 标题渲染失败，跳过', e); }
                finally { document.body.removeChild(wrap); }
            }
        }
        assets.push(await capture(card, true));
        return assets;
    }

    async function mergeImgs(assets) {
        const maxW = assets.reduce((m, a) => Math.max(m, a.width), 0);
        const GAP = 84, PAD = 48;
        const bodyH = assets.reduce((s, a, i) => s + a.height + (i ? GAP : 0), 0);
        const W = maxW + PAD * 2, H = PAD + bodyH + PAD;
        const C = document.createElement('canvas');
        C.width = W; C.height = H;
        const G = C.getContext('2d');
        G.fillStyle = '#ffffff';
        G.fillRect(0, 0, W, H);
        let y = PAD;
        for (const a of assets) {
            if (!a || !a.width || !a.height) continue;
            G.drawImage(a.source, PAD, y, a.width, a.height);
            y += a.height + GAP;
        }
        const uri = C.toDataURL('image/png');
        // 画布超限时浏览器会返回 "data:,"，这里显式报错便于提示
        if (!uri || uri.length <= 1000) throw new Error('图片过大，生成失败');
        return uri;
    }

    const toBlob = uri => fetch(uri).then(r => r.blob());

    function savePNG(uri) {
        const a = document.createElement('a');
        a.download = `${document.title || 'zhihu-snap'}-${Date.now()}.png`;
        a.href = uri; a.click();
    }

    function toClip(uri) {
        if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return;
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(uri) })]);
    }

    // 将截图过程中的异常统一转为中文提示
    function zhErrorMsg(err) {
        const msg = String(err?.message ?? err ?? '');
        if (/canvas is empty|drawImage|InvalidStateError/i.test(msg)) return '画布内容为空，请刷新页面后重试';
        if (/tainted|cross-origin|SecurityError/i.test(msg)) return '图片跨域受限，请刷新页面后重试';
        if (/too large|out of memory|exceed|maximum/i.test(msg)) return '内容过长，超出浏览器画布上限';
        if (/截图为空|渲染结果为空|图片过大/.test(msg)) return msg;
        return '截取出错，请刷新页面后重试';
    }

    async function screenshotCard(card) {
        let undo = () => {};
        try {
            undo = hideNodes(findRemov(card));
            let assets;
            try {
                assets = await collect(card);
            } catch (e) {
                // 首轮可能遇到页面重渲染，稍等后重试一次
                console.warn('[截图] 首次截图失败，重试一次', e);
                await new Promise(r => setTimeout(r, 300));
                assets = await collect(card);
            }
            undo(); undo = () => {};
            const uri = await mergeImgs(assets);
            savePNG(uri);
            toClip(uri)?.catch(e => console.warn('[截图] 剪贴板写入失败', e));
            return true;
        } catch (err) {
            console.error('[截图] 异常:', err);
            showToast(`截图失败：${zhErrorMsg(err)}`);
            return false;
        } finally { undo(); }
    }

    const ImageSVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M6.002 5.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"/><path d="M2.002 1a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2h-12zm12 1a1 1 0 0 1 1 1v6.5l-3.777-1.947a.5.5 0 0 0-.577.093l-3.71 3.71-2.66-1.772a.5.5 0 0 0-.63.062L1.002 12V3a1 1 0 0 1 1-1h12z"/></svg>';
    const ShotSVG = '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" fill="currentColor" viewBox="0 0 14 14"><path d="M0 0h14v14H0z" fill="none"/><path fill="currentColor" fill-rule="evenodd" d="M3.913.197a.75.75 0 1 1 .16 1.492q-.514.056-1.026.116l-.07.008a1.34 1.34 0 0 0-1.174 1.175q-.06.543-.118 1.088a.75.75 0 0 1-1.492-.154q.059-.558.12-1.102A2.84 2.84 0 0 1 2.805.323l.07-.008q.512-.06 1.038-.118M9.26.863a.75.75 0 0 1 .826-.666q.526.057 1.037.118l.071.008a2.84 2.84 0 0 1 2.492 2.497q.061.543.12 1.102a.75.75 0 1 1-1.492.154q-.057-.545-.118-1.088a1.34 1.34 0 0 0-1.174-1.175l-.07-.008q-.512-.061-1.026-.116A.75.75 0 0 1 9.26.863m0 12.275a.75.75 0 0 0 .826.665q.526-.058 1.037-.117l.071-.009a2.84 2.84 0 0 0 2.492-2.497q.061-.543.12-1.102a.75.75 0 1 0-1.492-.154q-.057.546-.118 1.088a1.34 1.34 0 0 1-1.174 1.175l-.07.008q-.512.061-1.026.116a.75.75 0 0 0-.666.827m-4.522 0a.75.75 0 0 1-.826.665q-.526-.058-1.037-.117l-.071-.009A2.84 2.84 0 0 1 .313 11.18q-.061-.543-.12-1.102a.75.75 0 0 1 1.492-.154q.057.546.118 1.088c.069.612.56 1.104 1.174 1.175l.07.008q.512.061 1.027.116a.75.75 0 0 1 .665.827m.913-9.916a.5.5 0 0 0-.438.259l-.54.978l-.083.007l-.046.004A1.724 1.724 0 0 0 2.99 5.93c-.074.507-.146 1.056-.146 1.624s.072 1.118.146 1.624a1.724 1.724 0 0 0 1.554 1.46l.046.004h.01c.758.066 1.567.136 2.4.136c.831 0 1.64-.07 2.399-.135l.056-.005a1.724 1.724 0 0 0 1.553-1.46c.075-.506.147-1.056.147-1.624s-.072-1.117-.147-1.624a1.724 1.724 0 0 0-1.553-1.46l-.047-.004l-.082-.007l-.54-.978a.5.5 0 0 0-.438-.259zM7 8.94c.96 0 1.5-.54 1.5-1.5s-.54-1.5-1.5-1.5s-1.5.54-1.5 1.5s.54 1.5 1.5 1.5" clip-rule="evenodd"/></svg>';
    const SaveSVG = '<svg width="15" height="15" viewBox="0 0 14 14"><path fill="currentColor" fill-rule="evenodd" d="M7 14A7 7 0 1 0 7 0a7 7 0 0 0 0 14m3.146-5.69l-2.793 2.793a.5.5 0 0 1-.707 0L3.854 8.31a.5.5 0 0 1 .353-.853H6V3.75a1 1 0 0 1 2 0v3.707h1.793a.5.5 0 0 1 .353.853" clip-rule="evenodd"/></svg>';
    const SySVG = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.6v7"/><path d="M5.2 6.9 8 9.7l2.8-2.8"/><path d="M2.8 10.8v1.5a1.3 1.3 0 0 0 1.3 1.3h7.8a1.3 1.3 0 0 0 1.3-1.3v-1.5"/></svg>';
    const BtnHTML = `<button class="zh-img-btn zh-icon-btn" title="保存图片">${ImageSVG}</button><button class="zh-shot-btn zh-icon-btn" title="文章截图">${ShotSVG}</button><button class="zh-save-btn zh-icon-btn" title="保存为Markdown">${SaveSVG}</button><button class="zh-siyuan-btn zh-icon-btn" title="发送到思源（右键设置）">${SySVG}</button>`;

    function injectButtons() {
        for (const rt of document.querySelectorAll('.RichText')) {
            try {
                // 跳过编辑器中的 RichText
                if (rt.parentElement.classList.contains('Editable')) continue;

                // 专栏文章页只注入一次
                if (location.hostname.includes('zhuanlan')) {
                    if (rt.closest('.Post-Main')?.querySelector('.zh-wrap')) continue;
                } else {
                    // 跳过转发的想法
                    if (rt.closest('.PinItem')) {
                        if (!rt.closest('.RichContent-inner')) continue;
                        if (rt.closest('.PinItem-content-originpin')) continue;
                    }
                    // 已注入过
                    if (rt.closest('.RichContent')?.querySelector('.zh-wrap')) continue;
                    // 有展开更多的内容
                    const ri = rt.closest('.RichContent-inner');
                    if (ri && ri.querySelector('.ContentItem-more')) continue;
                    if (rt.closest('.RichContent')?.querySelector('.ContentItem-expandButton')) continue;
                }

                const wrap = document.createElement('div');
                wrap.className = 'zh-wrap';
                wrap.setAttribute(ATTR_SHOT, ''); // 截图时排除悬浮按钮
                wrap.innerHTML = `<div class="zh-container">${BtnHTML}</div>`;

                let parent = rt.closest('.List-item') || rt.closest('.Post-content') || rt.closest('.PinItem') || rt.closest('.CollectionDetailPageItem') || rt.closest('.Card');
                if (parent?.querySelector('.Catalog')) {
                    wrap.firstElementChild.style.cssText = 'position:fixed;top:unset;bottom:60px;';
                }

                const container = rt.closest('.RichContent') || rt.closest('.Post-RichTextContainer');
                if (!container) continue;
                container.prepend(wrap);

                // 保存图片按钮：先弹出选择窗口（默认全选），确认后再下载
                const btnImg = wrap.querySelector('.zh-img-btn');
                btnImg.addEventListener('click', throttle(() => {
                    // rt 可能因知乎重渲染失效，回退到仍在文档中的容器
                    const source = rt.isConnected ? rt : container;
                    const urls = extractImages(source);
                    if (urls.length === 0) {
                        showToast('ⓘ 未找到图片');
                        return;
                    }
                    showImagePicker(urls, async (selected) => {
                        try {
                            await saveImages(source, selected);
                            flash(btnImg, ImageSVG, true);
                        } catch (err) {
                            console.log(err);
                            flash(btnImg, ImageSVG, false);
                        }
                    });
                }));

                // 文章截图按钮
                const btnShot = wrap.querySelector('.zh-shot-btn');
                btnShot.addEventListener('click', throttle(async () => {
                    try {
                        // rt 可能因知乎重渲染失效（失效节点无布局，截图会得到空画布）
                        const card = findCard(rt.isConnected ? rt : container);
                        flash(btnShot, ShotSVG, await screenshotCard(card));
                    } catch (err) {
                        console.log(err);
                        flash(btnShot, ShotSVG, false);
                    }
                }));

                // 保存为Markdown按钮（右键复制）
                const btnSave = wrap.querySelector('.zh-save-btn');
                btnSave.addEventListener('click', throttle(async () => {
                    try {
                        const md = buildMarkdown(rt);
                        if (!md) {
                            showToast('ⓘ 未找到内容');
                            return;
                        }
                        saveAs(new Blob([md], { type: 'text/plain' }), getFilename(rt) + '.md');
                        flash(btnSave, SaveSVG, true);
                    } catch (err) {
                        console.log(err);
                        flash(btnSave, SaveSVG, false);
                    }
                }));

                btnSave.addEventListener('contextmenu', async (e) => {
                    e.preventDefault();
                    try {
                        const md = buildMarkdown(rt);
                        if (!md) { showToast('ⓘ 未找到内容'); return; }
                        await navigator.clipboard.writeText(md);
                        flash(btnSave, SaveSVG, true);
                    } catch (err) {
                        console.log(err);
                        flash(btnSave, SaveSVG, false);
                    }
                });

                // 发送到思源按钮（右键打开设置）
                const btnSy = wrap.querySelector('.zh-siyuan-btn');
                btnSy.addEventListener('click', throttle(async () => {
                    try {
                        // 以按钮所在的实时容器为准：知乎重渲染后注入时的 rt / container 可能已失效
                        const liveBox = btnSy.closest('.RichContent') || btnSy.closest('.Post-RichTextContainer') || wrap.parentElement;
                        const liveRt = liveBox?.querySelector('.RichText') || rt;
                        const path = await sendToSiyuan(pickContentNode(liveRt, liveBox));
                        if (!path) return;
                        flash(btnSy, SySVG, true);
                        showToast('已保存到思源：' + path, 2200);
                    } catch (err) {
                        console.log(err);
                        flash(btnSy, SySVG, false);
                        showToast('ⓘ ' + syErrMsg(err), 2600);
                    }
                }));

                btnSy.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    openSiyuanSettings();
                });
            } catch (e) { /* skip broken content */ }
        }
    }

    // ==================== 页面初始化 ====================
    // 样式立即注入，避免按钮先出现后套样式
    const style = document.createElement('style');
    style.textContent = `
        .RichContent{position:relative;}
        .zh-wrap{position:absolute;left:-4.5em;top:0;user-select:none;z-index:2;}
        .zh-container{position:sticky;top:120px;display:flex;flex-direction:column;gap:8px;}
        .zh-icon-btn{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;border:none;cursor:pointer;background:${ACCENT};color:#fff;padding:0;font-size:12px;line-height:1;transition:background .2s,transform .2s;}
        .zh-icon-btn:hover{background:#1565d0;transform:scale(1.1);}
        .RichContent:has(.ContentItem-more) .zh-wrap,.Post-RichTextContainer:has(.ContentItem-more) .zh-wrap{display:none;}
        .Card:has(.zh-wrap){overflow:visible!important;}
        .zh-time{font-size:14px;color:#999;line-height:1.6;margin:0 0 10px;}
    `;
    document.head.appendChild(style);

    // ==================== 页面美化 ====================
    // 问题页：隐藏右侧「相关问题 / 大家都在搜」栏，正文列居中加宽（宽度改 --zh-read-max）
    // 顶栏：搜索框整组绝对居中，「+」按钮留出 16px 间距
    const beauty = document.createElement('style');
    beauty.id = 'zh-beautify';
    beauty.textContent = `
        :root{--zh-read-max:900px;}
        .QuestionPage aside,
        .QuestionPage [class*="sideColumn"],
        .QuestionPage [class*="SideColumn"]{display:none!important;}
        .QuestionPage div:has(>[class*="mainColumn"]),
        .QuestionPage div:has(>div>[class*="mainColumn"]){width:100%!important;max-width:none!important;justify-content:center!important;}
        .QuestionPage [class*="mainColumn"],
        .QuestionPage [class*="MainColumn"]{width:min(var(--zh-read-max),calc(100% - 32px))!important;max-width:none!important;margin:0 auto!important;}

        /* 问题页顶部是整屏宽的通栏，把里面文字右移，让它和收窄后的正文栏对齐。
           用内边距而不是改宽度：改宽度会把右侧「被浏览」数字挤出可视区被裁掉 */
        .QuestionPage .QuestionHeader-main{padding-left:max(0px,calc((100vw - var(--zh-read-max))/2 - 140px))!important;}

        /* 首页 / 关注：隐藏右侧栏（创作中心、大家都在搜），信息流居中加宽 */
        .Topstory-container{width:min(var(--zh-read-max),calc(100% - 32px))!important;max-width:none!important;margin:0 auto!important;justify-content:center!important;}
        .Topstory-container > div:not(.Topstory-mainColumn){display:none!important;}
        .Topstory-mainColumn{width:100%!important;max-width:none!important;}

        /* 专栏文章页：隐藏右侧栏，正文居中加宽 */
        .Post-content > div:has(.Post-Main){width:min(var(--zh-read-max),calc(100% - 32px))!important;max-width:none!important;margin:0 auto!important;justify-content:center!important;}
        .Post-content > div:has(.Post-Main) > div:not(:has(.Post-Main)){display:none!important;}
        .Post-content > div:has(.Post-Main) > div:has(.Post-Main),
        .Post-content > div:has(.Post-Main) > div > div:has(> .Post-Main),
        .Post-Main,.Post-Header,.Post-RichTextContainer{width:100%!important;max-width:none!important;}

        /* 搜索结果页：收窄右侧栏（大家都在搜等），结果列铺满
           注意不能用 display:none 隐藏侧栏，否则会触发知乎的“搜索模式”顶栏，出现两条标签栏 */
        .Search-container > div:not(.SearchMain){width:0!important;min-width:0!important;max-width:0!important;flex:0 0 0px!important;overflow:hidden!important;padding:0!important;margin:0!important;}
        .SearchMain{width:100%!important;max-width:none!important;}

        .AppHeader{position:relative!important;}
        .AppHeader .SearchBar.TopNavigationSearchBar{position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;z-index:3;}
        .AppHeader .SearchBar-tool{flex:0 0 auto!important;}
        .AppHeader .SearchBar-input{margin-left:0!important;margin-right:0!important;}
        .AppHeader .SearchBar-askDropdownButton{margin-left:16px!important;}
    `;
    document.head.appendChild(beauty);

    // 顶栏精简：去掉「专栏 / 圈子 / AI Works / 故事」以及「直答」
    // 知乎类名常带哈希，这里按「热榜」之后的顺序与文案定位，比写死类名稳
    function hideHeaderExtras() {
        const header = document.querySelector('.AppHeader') || document.querySelector('header');
        if (!header) return;
        const hide = el => el.style.setProperty('display', 'none', 'important');

        const nav = header.querySelector('.AppHeader-Tabs') || header.querySelector('nav');
        if (nav) {
            const kids = [...nav.children];
            const hot = kids.findIndex(k => /热榜/.test(k.textContent || ''));
            if (hot > -1) kids.slice(hot + 1).forEach(hide);
            else kids.forEach(k => { if (/专栏|圈子|AI Works|故事/.test(k.textContent || '')) hide(k); });
        }

        for (const el of header.querySelectorAll('a, button')) {
            const label = (el.getAttribute('aria-label') || '') + (el.title || '') + (el.textContent || '');
            if (/直答/.test(label)) hide(el);
        }
    }
    hideHeaderExtras();

    // 回答的「发布于 / 编辑于」原本在卡片底部，这里挪到正文顶部
    function moveAnswerTime() {
        if (!/\/question\//.test(location.pathname)) return;
        for (const card of document.querySelectorAll('.ContentItem, .List-item')) {
            const rt = card.querySelector('.RichText');
            if (!rt) continue;
            const box = rt.closest('.RichContent') || rt.parentElement;
            if (!box || box.querySelector('.zh-time')) continue;

            let timeEl = card.querySelector('.ContentItem-time');
            if (!timeEl) {
                timeEl = [...card.querySelectorAll('div, span')].find(el =>
                    el.children.length === 0 && /^(发布于|编辑于)/.test((el.textContent || '').trim())
                );
            }
            const text = (timeEl?.textContent || '').trim();
            if (!text || text.length > 60) continue;

            const div = document.createElement('div');
            div.className = 'zh-time';
            div.textContent = text;
            box.prepend(div);
            timeEl.style.setProperty('display', 'none', 'important');
        }
    }
    moveAnswerTime();

    // 按钮统一固定在正文左侧：窄窗口下正文左边距可能不足 4.5em，
    // 按实际可用空间收紧偏移，避免按钮被视口裁掉
    function fitWrapLeft() {
        for (const wrap of document.querySelectorAll('.zh-wrap')) {
            const box = wrap.parentElement;
            if (!box) continue;
            const rect = box.getBoundingClientRect();
            if (!rect.width) continue; // 内容尚未显示时不做测量
            wrap.style.left = rect.left < 76 ? `-${Math.max(4, rect.left - 6)}px` : '';
        }
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(fitWrapLeft, 150);
    });

    // 首屏由 MutationObserver 触发，这里仅作兜底
    scheduleInject();

    let scrollTimer = null;
    window.addEventListener('scroll', () => {
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(scheduleInject, 300);
    });

    console.log('知乎阅读助手初始化成功');
})();