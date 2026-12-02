/* AI 얼굴상 분석기 — single-test.html, couple-test.html */

const MODEL_URL = { male: './tm-my-image-model/', female: './woman/' };
const KAKAO_KEY = 'fac5df1c693b885ee4ea1ce4a187f2a6';
const SITE_URL = 'https://pro-ai-face.netlify.app/';
const RETRY = '재검사';

const $ = (sel, root = document) => root.querySelector(sel);

/* ---------- models: load once per gender, warm up once ---------- */

const modelCache = {};

function getModel(gender) {
    if (!modelCache[gender]) {
        const base = MODEL_URL[gender];
        modelCache[gender] = tmImage.load(base + 'model.json', base + 'metadata.json')
            .then(async (model) => {
                // 첫 예측은 GPU 셰이더 준비 때문에 느립니다. 빈 화면으로 미리 한 번 돌려 둡니다.
                const blank = document.createElement('canvas');
                blank.width = blank.height = 224;
                await model.predict(blank);
                return model;
            })
            .catch((error) => {
                delete modelCache[gender];
                throw error;
            });
    }
    return modelCache[gender];
}

function preload(gender) {
    const run = () => getModel(gender).catch(() => {});
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 300);
}

/* ---------- predictions ---------- */

function rank(predictions) {
    return [...predictions].sort((a, b) => b.probability - a.probability);
}

// 궁합에서는 '재검사'를 뺀 나머지 중 가장 높은 것을 씁니다.
function bestNonRetry(predictions) {
    return rank(predictions).find((p) => p.className !== RETRY);
}

function kindOf(className) {
    if (className.includes('테토')) return 'teto';
    if (className.includes('에겐')) return 'egen';
    return 'retry';
}

const pct = (p) => (p * 100).toFixed(1) + '%';

/* ---------- copy ---------- */

// [최소 확률(%), 한 줄, 등급]
const VERDICTS = {
    '테토남': [
        [90, '그래서? 자신있다고?', '그냥 테토짱'],
        [70, '솔직히 내가 아니면 누가 테토남이냐고', '테토가이'],
        [50, '애매하긴 해~', '테토남'],
    ],
    '에겐남': [
        [90, '니가 나 지켜', '에겐킹카'],
        [70, '왜 연락안보지? 정 털렸나?', '에겐프린스'],
        [50, '왜 나 신경 안써줘?', '에겐남'],
    ],
    '테토녀': [
        [90, '창피하니까 프로포즈는 둘이 있을때 해. 아니면 걍 내가 할거임ㅇㅇ', '테토창시자'],
        [70, '아니 오늘 몇 차까지 갈꺼냐고 이것아', '테토지도자'],
        [50, '귀여워 해주면 좋긴한데.. 애매하긴 해~ 헿', '수줍 테토녀'],
    ],
    '에겐녀': [
        [90, '꾸꾸까까', "'에겐' 그 자체"],
        [70, '키만 작지 박력은 말도 안된다고!', '에겐햄스터'],
        [50, '같이 해보고 싶은데..', '에겐녀..뭔진 몰라도 좀 해주자'],
    ],
};

function verdictFor(className, percent) {
    const tiers = VERDICTS[className];
    if (!tiers) return { quote: '', rank: className };
    const hit = tiers.find(([min]) => percent >= min);
    if (hit) return { quote: hit[1], rank: hit[2] + '급' };
    return { quote: '살짝 기운 정도예요', rank: className };
}

const RETRY_COPY = {
    male: ['재검사 오류!', '카메라 닦고 한번만 더..해보쉴래요..? 좀 이상한디..'],
    female: ['혹시 공주야?', '공주사전 봐야돼서 한번만 더 찍어줘..ㅠㅠ'],
};

function coupleCopy(p1, p2) {
    const k1 = kindOf(p1.className), k2 = kindOf(p2.className);
    const v1 = p1.probability * 100, v2 = p2.probability * 100;
    const bothVeryHigh = v1 >= 90 && v2 >= 90;
    const eitherHigh = v1 >= 70 || v2 >= 70;
    const tier = bothVeryHigh ? 0 : eitherHigh ? 1 : 2;

    const table = {
        'teto-teto': [
            ['불꽃처럼 타오르는 궁합', '두 사람의 넘치는 카리스마가 만나면 무엇이든 해낼 수 있는 최고의 파트너가 될 것입니다. 때로는 강하게 부딪히겠지만, 서로를 이해하면 그 누구도 막을 수 없는 조합입니다.', '이 나라를 함께 다스리던 왕과 왕비였던 두 사람! 이번 생에도 만나 제왕의 기운으로 모든 것을 손에 넣을 것입니다.'],
            ['에너지 넘치는 궁합', '한 명의 리더십이 다른 한 명의 에너지를 이끌어내는 건강하고 활기찬 관계입니다. 서로의 의견을 존중해준다면 완벽한 조화를 이룰 거예요.', '서로 다른 진영의 라이벌 장군이었던 두 사람. 끝없는 다툼 끝에 서로의 가치를 인정했듯, 이번 생에는 함께 힘을 합쳐 위대한 성공을 이룰 것입니다.'],
            ['티키타카 궁합', '서로의 긍정적인 에너지가 만나 즐거운 시간을 보낼 수 있습니다. 큰 갈등 없이 편안하고 유쾌한 관계를 유지할 수 있어요.', '같은 도량의 스승과 제자였던 두 사람. 서로에게 부족한 점을 채워주며 함께 성장하는 관계입니다. 이번 생에도 서로에게 좋은 영향을 주며 발전할 것입니다.'],
        ],
        'egen-egen': [
            ['서로에게 스며드는 궁합', '서로를 향한 애정과 관심이 넘쳐 흐르는 천생연분! 둘이 함께라면 평생을 함께할 동반자가 될 것입니다.', '서로의 고단한 마음을 보듬어주던 오랜 벗이었던 두 사람. 이번 생에도 서로의 아픔을 치유해주며 영혼의 안식처가 되어줄 것입니다.'],
            ['서로를 챙겨주는 궁합', '한 명이 리드하면 다른 한 명이 따르는 완벽한 균형! 서로의 마음을 깊이 이해하고 배려하는 따뜻한 관계가 될 것입니다.', '길 잃은 두 여행자였던 두 사람. 힘든 여정 속에서 서로를 지탱해주었듯, 이번 생에도 서로의 버팀목이 되어줄 것입니다.'],
            ['풋풋한 힐링 궁합', '서로의 감정을 섬세하게 공유하며 안정감을 느낄 수 있는 관계입니다. 소소한 행복을 함께 나누며 성장하는 아름다운 사랑을 만들 수 있어요.', '같은 공간의 작은 새와 토끼였던 두 사람. 서로의 존재를 알아차리고 조용히 행복을 누렸듯, 이번 생에는 소박하고 아기자기한 행복을 만들어갈 것입니다.'],
        ],
        'mixed': [
            ['운명처럼 끌리는 궁합', '강렬한 카리스마와 순수한 매력이 만나 서로에게 없어서는 안 될 존재가 될 것입니다. 드라마 같은 사랑이 시작될 거예요!', '용맹한 장군과 곤경에 빠진 공주였던 두 사람. 한 명은 다른 한 명을 지키기 위해 모든 것을 바쳤고, 다른 한 명은 그에게 모든 것을 내어주었듯, 이번 생에도 서로에게 가장 소중한 존재가 될 것입니다.'],
            ['서로의 빈틈을 채워주는 궁합', '한 사람의 확고한 추진력이 다른 사람의 섬세함을 만나 가장 이상적인 관계를 형성합니다. 서로에게 부족한 부분을 채워주며 시너지를 발휘할 거예요.', '마님과 충직한 집사였던 두 사람. 모든 것을 책임지는 마님과 뒤에서 묵묵히 보좌하는 집사였듯, 이번 생에는 서로를 믿고 의지하며 모든 어려움을 함께 헤쳐나갈 것입니다.'],
            ['담백하고 안정적인 궁합', '서로 다른 성향이지만, 그 차이를 인정하고 이해하는 성숙한 관계입니다. 큰 사건 없이 평온하고 행복한 사랑을 이어나갈 수 있어요.', '고양이와 강아지였던 두 사람. 항상 투닥거렸지만 서로에게 없어서는 안 될 존재였듯, 이번 생에는 평생의 동반자로 함께할 것입니다.'],
        ],
    };
    const key = k1 === k2 ? `${k1}-${k2}` : 'mixed';
    const [title, body, pastLife] = table[key][tier];
    return { title, body, pastLife };
}

/* ---------- images ---------- */

// 큰 사진은 줄여서 메모리와 분석 시간을 아낍니다.
function fileToCanvas(file, max = 1080) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, max / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas);
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없어요')); };
        img.src = url;
    });
}

function snapshot(canvas) {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    return copy;
}

function photoInto(figure, canvas, alt) {
    figure.querySelectorAll('img').forEach((n) => n.remove());
    const img = new Image();
    img.src = canvas.toDataURL('image/jpeg', 0.9);
    img.alt = alt;
    figure.appendChild(img);
}

/* ---------- camera ---------- */

let webcam = null;
let rafId = null;

async function startCamera(container) {
    webcam = new tmImage.Webcam(480, 480, true);
    await webcam.setup({ facingMode: 'user' });
    await webcam.play();
    container.querySelectorAll('canvas').forEach((n) => n.remove());
    container.prepend(webcam.canvas);
    container.classList.add('has-photo');
    const loop = () => {
        if (!webcam) return;
        webcam.update();
        rafId = requestAnimationFrame(loop);
    };
    loop();
}

function stopCamera() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (webcam) {
        webcam.stop();
        webcam.canvas.remove();
    }
    webcam = null;
}

function cameraErrorText(error) {
    if (error && error.name === 'NotAllowedError') return '카메라 권한이 꺼져 있어요. 브라우저 설정에서 카메라를 허용하거나, 사진 고르기를 써 주세요.';
    return '카메라를 켜지 못했어요. 사진 고르기로 해 주세요.';
}

/* ---------- shared UI ---------- */

function show(screenId) {
    document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== screenId; });
    window.scrollTo(0, 0);
}

function fillLabel(label, prediction) {
    const kind = kindOf(prediction.className);
    label.classList.remove('label--teto', 'label--egen', 'label--retry');
    label.classList.add('label--' + kind);
    $('.type', label).textContent = prediction.className;
    $('.pct', label).textContent = pct(prediction.probability);
}

function pressOn(scope) {
    scope.classList.remove('is-pressing');
    void scope.offsetWidth;
    scope.classList.add('is-pressing');
}

let adLoaded = false;
function loadAd() {
    document.querySelectorAll('.screen:not([hidden]) .kakao_ad_area').forEach((ad) => { ad.style.display = 'block'; });
    if (adLoaded) return;
    adLoaded = true;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://t1.daumcdn.net/kas/static/ba.min.js';
    document.body.appendChild(s);
}

let shareText = 'AI 얼굴상 분석기로 나의 얼굴상과 궁합을 확인해보세요!';

function share(platform) {
    const url = location.href.split('#')[0].split('?')[0];
    switch (platform) {
        case 'kakao':
            if (window.Kakao) {
                if (!Kakao.isInitialized()) Kakao.init(KAKAO_KEY);
                Kakao.Share.sendDefault({
                    objectType: 'feed',
                    content: {
                        title: 'AI 얼굴상 분석기',
                        description: shareText,
                        imageUrl: SITE_URL + 'icon/og-image.png',
                        link: { mobileWebUrl: url, webUrl: url },
                    },
                    buttons: [{ title: '나도 해보기', link: { mobileWebUrl: url, webUrl: url } }],
                });
            } else {
                alert('카카오톡 공유를 불러오지 못했어요. 링크 복사를 써 주세요.');
            }
            break;
        case 'x':
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
            break;
        case 'facebook':
            window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener');
            break;
        case 'copy':
            navigator.clipboard.writeText(`${shareText} ${url}`)
                .then(() => alert('결과와 링크를 복사했어요.'))
                .catch(() => alert('복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.'));
            break;
    }
}

function wireShare() {
    document.querySelectorAll('[data-share]').forEach((btn) => {
        btn.addEventListener('click', () => share(btn.dataset.share));
    });
}

/* ================= single test ================= */

function initSingle() {
    const slot = $('#slot');
    const status = $('#slot-status');
    const hint = $('#slot-hint');
    const fileInput = $('#file-input');
    const pickActions = $('#pick-actions');
    const cameraActions = $('#camera-actions');
    const gender = () => $('input[name="gender"]:checked').value;
    let busy = false;

    preload(gender());
    document.querySelectorAll('input[name="gender"]').forEach((r) => r.addEventListener('change', () => preload(gender())));

    function setBusy(text) {
        busy = Boolean(text);
        status.textContent = text || '';
        $('#btn-camera').disabled = busy;
        $('#btn-file').disabled = busy;
    }

    async function analyse(canvas) {
        setBusy('얼굴상 보는 중…');
        try {
            const g = gender();
            const model = await getModel(g);
            const predictions = await model.predict(canvas);
            const ranked = rank(predictions);
            const top = ranked[0];

            if (top.className === RETRY) {
                const [title, message] = RETRY_COPY[g];
                $('#retry-title').textContent = title;
                $('#retry-message').textContent = message;
                show('screen-retry');
                return;
            }

            const v = verdictFor(top.className, top.probability * 100);
            photoInto($('#result-photo'), canvas, `분석한 사진: ${top.className}`);
            fillLabel($('#result-label'), top);
            $('#result-quote').textContent = v.quote;
            $('#result-rank').textContent = v.rank;

            const list = $('#result-probs');
            list.replaceChildren(...predictions.map((p) => {
                const li = document.createElement('li');
                const kind = kindOf(p.className);
                li.innerHTML = `<span class="name"></span><span class="track"><span class="fill fill--${kind}"></span></span><span class="num"></span>`;
                $('.name', li).textContent = p.className;
                $('.fill', li).style.width = pct(p.probability);
                $('.num', li).textContent = pct(p.probability);
                return li;
            }));

            shareText = `[AI 얼굴상 분석] 나는 ${pct(top.probability)} ${top.className}, ${v.rank}! 너도 해봐`;
            show('screen-result');
            pressOn($('#screen-result'));
            loadAd();
        } catch (error) {
            console.error(error);
            setBusy('');
            alert(`분석하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.\n(${error.message})`);
        } finally {
            setBusy('');
        }
    }

    $('#btn-file').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        fileInput.value = '';
        if (!file) return;
        if (!file.type.startsWith('image/')) { alert('사진 파일만 넣을 수 있어요.'); return; }
        const canvas = await fileToCanvas(file);
        hint.hidden = true;
        slot.classList.add('has-photo');
        slot.querySelectorAll('img').forEach((n) => n.remove());
        const preview = new Image();
        preview.src = canvas.toDataURL('image/jpeg', 0.85);
        preview.alt = '고른 사진';
        slot.prepend(preview);
        analyse(canvas);
    });

    $('#btn-camera').addEventListener('click', async () => {
        setBusy('카메라 켜는 중…');
        try {
            await startCamera(slot);
            hint.hidden = true;
            pickActions.hidden = true;
            cameraActions.hidden = false;
            setBusy('');
            $('#btn-capture').focus();
        } catch (error) {
            console.error(error);
            setBusy('');
            stopCamera();
            alert(cameraErrorText(error));
        }
    });

    $('#btn-camera-cancel').addEventListener('click', () => {
        stopCamera();
        slot.classList.remove('has-photo');
        hint.hidden = false;
        cameraActions.hidden = true;
        pickActions.hidden = false;
    });

    $('#btn-capture').addEventListener('click', () => {
        if (!webcam || busy) return;
        const shot = snapshot(webcam.canvas);
        stopCamera();
        const still = new Image();
        still.src = shot.toDataURL('image/jpeg', 0.85);
        still.alt = '찍은 사진';
        slot.prepend(still);
        cameraActions.hidden = true;
        pickActions.hidden = false;
        analyse(shot);
    });

    wireShare();
    show('screen-setup');
}

/* ================= couple test ================= */

function initCouple() {
    const state = {
        player1: { canvas: null },
        player2: { canvas: null },
    };
    const players = {
        player1: $('[data-player="player1"]'),
        player2: $('[data-player="player2"]'),
    };
    const startBtn = $('#btn-couple-start');
    let cameraFor = null;

    const genderOf = (p) => $(`input[name="gender-${p}"]:checked`).value;
    const label = (p) => (p === 'player1' ? '첫 번째 사람' : '두 번째 사람');

    preload(genderOf('player1'));
    preload(genderOf('player2'));

    function refreshStart() {
        const ready = state.player1.canvas && state.player2.canvas;
        startBtn.disabled = !ready;
        startBtn.textContent = ready ? '궁합 보기' : '두 사람 사진을 넣어 주세요';
    }

    function setPhoto(p, canvas) {
        state[p].canvas = canvas;
        const slot = $('.slot', players[p]);
        slot.classList.add('has-photo');
        $('.slot-hint', slot).hidden = true;
        slot.querySelectorAll('img').forEach((n) => n.remove());
        const img = new Image();
        img.src = canvas.toDataURL('image/jpeg', 0.85);
        img.alt = `${label(p)} 사진`;
        slot.prepend(img);
        slot.setAttribute('aria-label', `${label(p)} 사진 바꾸기`);
        refreshStart();
    }

    Object.entries(players).forEach(([p, el]) => {
        const input = $('input[type="file"]', el);
        $('[data-action="file"]', el).addEventListener('click', () => input.click());
        input.addEventListener('change', async () => {
            const file = input.files[0];
            input.value = '';
            if (!file) return;
            if (!file.type.startsWith('image/')) { alert('사진 파일만 넣을 수 있어요.'); return; }
            setPhoto(p, await fileToCanvas(file));
        });
        $('[data-action="camera"]', el).addEventListener('click', async () => {
            cameraFor = p;
            $('#camera-title').textContent = `${label(p)} 찍기`;
            show('screen-camera');
            $('#camera-status').textContent = '카메라 켜는 중…';
            try {
                await startCamera($('#camera-slot'));
                $('#camera-status').textContent = '';
            } catch (error) {
                console.error(error);
                stopCamera();
                show('screen-setup');
                alert(cameraErrorText(error));
            }
        });
        el.querySelectorAll('input[type="radio"]').forEach((r) => r.addEventListener('change', () => preload(genderOf(p))));
    });

    $('#btn-couple-capture').addEventListener('click', () => {
        if (!webcam) return;
        const shot = snapshot(webcam.canvas);
        stopCamera();
        $('#camera-slot').classList.remove('has-photo');
        setPhoto(cameraFor, shot);
        show('screen-setup');
    });

    $('#btn-couple-cancel').addEventListener('click', () => {
        stopCamera();
        $('#camera-slot').classList.remove('has-photo');
        show('screen-setup');
    });

    startBtn.addEventListener('click', async () => {
        startBtn.disabled = true;
        startBtn.textContent = '궁합 보는 중…';
        try {
            const results = {};
            for (const p of ['player1', 'player2']) {
                const model = await getModel(genderOf(p));
                results[p] = bestNonRetry(await model.predict(state[p].canvas));
            }
            const r1 = results.player1, r2 = results.player2;
            photoInto($('#p1-photo'), state.player1.canvas, `첫 번째 사람: ${r1.className}`);
            photoInto($('#p2-photo'), state.player2.canvas, `두 번째 사람: ${r2.className}`);
            fillLabel($('#p1-label'), r1);
            fillLabel($('#p2-label'), r2);

            const copy = coupleCopy(r1, r2);
            $('#match-title').textContent = copy.title;
            $('#match-body').textContent = copy.body;
            $('#past-life').textContent = copy.pastLife;

            shareText = `[AI 궁합 테스트] 우리는 ${r1.className} & ${r2.className}, ${copy.title}이래! 너네 궁합도 봐봐`;
            show('screen-result');
            loadAd();
        } catch (error) {
            console.error(error);
            alert(`궁합을 보지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.\n(${error.message})`);
        } finally {
            refreshStart();
        }
    });

    wireShare();
    refreshStart();
    show('screen-setup');
}

/* ---------- boot ---------- */

document.addEventListener('DOMContentLoaded', () => {
    if ($('#btn-couple-start')) initCouple();
    else if ($('#btn-camera')) initSingle();
});
