/**
 * Japanese copy. Typed as `Dict`, so a missing or misspelled key is a
 * compile error. Product names (OpenCV, LightGBM…) stay in Latin script,
 * as they would in Japanese technical writing.
 */
import type { Dict } from './en'

const ja: Dict = {
  langName: '日本語',
  meta: { title: 'Argus: すべての写真に百の目を' },

  common: {
    switchLanguage: '言語',
    illustration: 'イメージ図',
    loading: '読み込み中…',
    openStudio: 'スタジオを開く',
    backToStory: 'Argus について',
  },

  nav: { what: '神話', how: '仕組み', concepts: 'コンセプト', faq: 'よくある質問' },

  hero: {
    title: 'すべての写真に、百の目を。',
    body: 'Argus は写真のバッチを一枚ずつ調べ、ブレ、露出の失敗、目つぶり、ひび割れ、撮影日時の欠落を見つけます。人の確認が必要な写真だけを知らせ、あなたの判断から学び続けます。',
    primary: 'デモを試す',
    secondary: '仕組みを見る',
    figure: '図 1',
    caption:
      '4 枚の写真を 1 回でスキャン。エッジはブラウザ上で動く Sobel フィルタです。ランドマーク、検出枠、ヒートマップ、スコアは、この写真そのものに Argus のモデルを実行した結果です。写真にカーソルを合わせると、機械の視点のまま止まります。',
    credit: 'ポートレート：Unsplash。コンクリート：Özgenel（2018）。',
    machine: '機械の視点',
    pass: '通過',
    flag: 'フラグ',
    notes: {
      portrait: '顔がフレームに触れていますが、目は開いていて鮮明。すべてを総合して、モデルは通過と判断。',
      cut: '暗がりに顔の半分。ボケ、露出不足、顔を検出できず。',
      blur: '通過したが、実はボケている。本物の見逃しです。だからこそ通過した写真の 10 枚に 1 枚は人が確認します。',
      crack: 'ひび割れを検出。撮影日時は端で切れています。',
    },
  },

  marquee: ['OpenCV', 'MediaPipe', 'EasyOCR', 'PyTorch', 'Grad-CAM', 'LightGBM', 'SHAP', '人による確認', 'FastAPI', 'Sobel'],

  myth: {
    title: '決して眠りきらない番人の名を持つ。',
    story: [
      'ギリシア神話のアルゴス・パノプテスは、百の目を持つ巨人です。いくつかの目が眠っていても残りの目は開いていたため、決して隙を見せませんでした。だからこそヘラは、彼にイオの見張りを命じました。',
      'やがてヘルメスが音楽と長い物語ですべての目を眠らせ、巨人は倒れます。ヘラはその百の目をクジャクの尾羽に移し、目は今もそこから世界を見つめています。',
    ],
    mapTitle: '神話がソフトウェアに与えたもの',
    map: [
      {
        myth: '百の目',
        product: 'たくさんの独立したチェック。鮮明さ、明るさ、ノイズ、顔、目、文字、ひび割れを、それぞれ専用の手法で測ります。',
      },
      {
        myth: 'すべては眠らない',
        product: '監査サンプル。フラグが立たなかった写真の 10% も人が確認します。見逃しを拾い、再現率を正直に測るためです。',
      },
      {
        myth: '命じるのはヘラ',
        product: 'ヒューマン・イン・ザ・ループ。Argus はフラグを立てるだけ。判断するのは人で、その判断がモデルを再学習させます。',
      },
    ],
    moral: 'ヘルメスの教訓：自分を信じきって眠らされる番人は失敗する。Argus は確かめられるように作られています。',
    usesTitle: '百の目が役立つ場所',
    uses: [
      { name: 'イベント・ポートレート撮影', body: '何百枚ものカットから、目つぶり、ブレ、見切れた顔を、お客様に見せる前に取り除きます。' },
      { name: '身分証・申請写真の受付', body: '使えない自撮りや証明写真を、数日後ではなくアップロードの時点で差し戻します。' },
      { name: 'インフラ点検', body: 'コンクリート、壁、橋のひび割れを見つけ、モデルがどこを見たかをヒートマップで示します。' },
      { name: '保険・現場の記録写真', body: 'すべての写真が鮮明で、明るさが適切で、撮影日時が読み取れることを確かめます。' },
    ],
  },

  how: {
    title: '写真のフォルダから、学び続けるモデルへ。',
    steps: [
      {
        name: 'バッチを入れる',
        body: '最大 100 枚。ポートレートか点検か、プロファイルを選びます。プロファイルが実行するチェックを決めるので、無駄な処理はしません。',
      },
      {
        name: 'すべての目が開く',
        body: 'OpenCV が鮮明さ、明るさ、ノイズを測り、MediaPipe が顔と目の開き具合を見つけ、EasyOCR が撮影日時を読み、PyTorch のネットワークがひび割れを探します。',
      },
      {
        name: '写真ごとにひとつのスコア',
        body: 'LightGBM がすべての測定値をまとめて読み、写真に本当の問題がある確率を出します。しきい値以上ならフラグが立ちます。',
      },
      {
        name: '人が判断する',
        body: 'フラグ付きの写真と無作為の監査サンプルが確認キューに入ります。検出枠、ヒートマップ、スコアの理由も一緒に表示されます。',
      },
      {
        name: 'Argus が学ぶ',
        body: 'すべての判断がラベルになります。再学習して新旧のモデルを比べ、コストが最も低いしきい値を選びます。',
      },
    ],
    visual: {
      checks: ['鮮明さ', '明るさ', 'ノイズ', '撮影日時', 'ひび割れ'],
      score: 'P(問題)',
      threshold: 'しきい値',
      flagged: 'フラグ',
      confirm: '問題あり',
      falseAlert: '誤検知',
      loop: ['判断', 'ラベル', '再学習', '新モデル'],
    },
  },

  concepts: {
    title: '中にあるアイデア',
    cvTitle: 'コンピュータビジョン',
    cvIntro: 'まずは速くて説明できる測定。ルールで解けないところにだけニューラルネットワークを使います。',
    hitlTitle: 'ヒューマン・イン・ザ・ループ',
    hitlIntro: 'モデルが提案し、人が決め、その決定が次の学習データになります。',
    cv: [
      {
        name: '鮮明さ',
        formula: 'blur = タイルごとの Var(∇²I) の中央値',
        body: 'ラプラシアンはエッジで大きく振れます。ボケた写真はエッジが柔らかく、分散が小さくなります。タイルの中央値を使うので、くっきりした日時表示だけでボケた写真が鮮明に見えることはありません。',
      },
      {
        name: '目の開き',
        formula: 'EAR = (‖p₂−p₆‖ + ‖p₃−p₅‖) / 2‖p₁−p₄‖',
        body: '目の周りの 6 点のランドマーク。幅に対する高さは目を閉じるほど 0 に近づき、0.15 未満で閉じていると判定します。',
      },
      {
        name: 'ノイズ',
        formula: 'σ = √(π/2) · Σ|I ∗ N| / 6(W−2)(H−2)',
        body: 'Immerkær の推定法。小さなカーネル N が滑らかな画像成分を打ち消し、残るのはほぼセンサーノイズです。',
      },
      {
        name: 'モデルが見た場所',
        formula: 'L = ReLU(Σₖ αₖ Aᵏ)',
        body: 'Grad-CAM はひび割れネットワークの各特徴マップを勾配で重み付けし、確認者が検証できるヒートマップを写真に重ねます。',
      },
    ],
    hitl: [
      {
        name: '判定ではなくフラグ',
        formula: '問題あり・見逃し → 1   誤検知・問題なし → 0',
        body: 'Argus は何も削除・却下しません。人が決め、その決定が学習ラベルとして保存されます。',
      },
      {
        name: '監査サンプリング',
        formula: 'P(確認 | フラグなし) = 0.10',
        body: 'フラグのない写真も一部確認しなければ、モデルの見逃しは見えません。監査サンプルが再現率を測れるようにします。',
      },
      {
        name: 'コストを考えたしきい値',
        formula: 'cost(t) = FP(t) + k · FN(t)',
        body: '見逃しが誤検知の何倍まずいかを指定すると、合計コストが最も低いしきい値を見つけます。',
      },
      {
        name: '再学習',
        formula: '人のラベルの重み = 3',
        body: '確認済みの写真は合成シードデータの 3 倍の重みで数えます。新しいモデルは毎回シンプルなベースラインと交差検証で比べます。',
      },
    ],
    resultsTitle: '約束ではなく、測定値',
    results: [
      { value: '0.9985', label: '4,058 枚のテスト画像でのひび割れモデルの適合率' },
      { value: '0.998', label: '同じ画像での再現率' },
      { value: '0.933', label: '点検スコアの ROC-AUC（5 分割交差検証）' },
    ],
    resultsNote: 'ひび割れデータセットは簡単なことで知られています。スコアモデルのシードデータには境界的なケースと 5% のラベルノイズを意図的に入れているので、こちらの数値は現実的です。',
  },

  faq: {
    title: 'よくある質問',
    items: [
      {
        q: 'デモのデータは本物ですか？',
        a: 'ひび割れ写真は公開データセット（Özgenel, 2018, CC BY 4.0）、ポートレートは Labeled Faces in the Wild のものです。ブレ、暗さ、白飛び、ノイズは境界的なケースも含めて意図的に加えているので、数値が良すぎることはありません。',
      },
      {
        q: 'GPU は必要ですか？',
        a: 'いいえ。すべて Google Cloud Run 上のひとつのコンテナで、CPU だけで動きます。ひび割れネットワークは小さな MobileNetV3 です。',
      },
      {
        q: 'なぜチェックの上に LightGBM を置くのですか？',
        a: '個々のチェックは単独ではノイズが多いからです。暗い写真が問題ないこともあれば、わずかなボケが見逃しになることもあります。勾配ブースティング木は測定値の組み合わせ方を学びます。再学習のたびにロジスティック回帰のベースラインも評価するので、複雑さに見合う効果があるか確かめられます。',
      },
      {
        q: '写真は保存されますか？',
        a: 'アップロードは稼働中のサーバーにだけ置かれ、サーバーが停止すると消えます。第三者には送信しません。',
      },
      {
        q: '最初の表示に時間がかかるのはなぜ？',
        a: '使われていないときサーバーは休止しています。起動してモデルを読み込むまで約 15 秒かかります。',
      },
      {
        q: '日本語で使えますか？',
        a: 'はい。ブラウザの言語設定から英語か日本語を自動で選び、右上でいつでも切り替えられます。',
      },
    ],
  },

  footer: {
    cta: '次のバッチに、百の目を。',
    studio: 'スタジオ',
    source: 'ソース',
    sourceCode: 'GitHub のコード',
    docs: '作り方のドキュメント',
    credits: 'データ：Özgenel（2018, CC BY 4.0）、Labeled Faces in the Wild、MediaPipe Face Landmarker。ヒーローのポートレート：Unsplash。',
    builtBefore: 'ラーメンとチャイを燃料に、',
    builtAfter: ' が制作',
  },

  pipeline: {
    title: '写真が Argus の中を流れるまで',
    body: 'アップロードから判定まで、そしてモデルに戻るまでのバッチの流れを追いかけます。各ステップをクリックすると、使っている技術とコードが表示されます。',
    live: (n: number) => `矢印の数値は、直近に完了したバッチ（${n} 枚）のものです。`,
    example: '矢印の数値は 10 枚のバッチの例です。バッチを実行すると、あなたの数値に変わります。',
    legend: { human: 'あなた', backend: 'サーバー', cv: 'コンピュータビジョン', ml: '機械学習', decide: '判定' },
    stack: '技術',
    code: 'コード',
    output: '出力',
    lanes: { portrait: 'ポートレートの流れ', inspection: '点検の流れ' },
    edges: {
      photos: (n: number) => `${n} 枚の写真`,
      oneByOne: '1 枚ずつ処理',
      features: '写真ごとに 17 の測定値',
      score: '0〜1 の確率',
      toReview: (n: number) => `${n} 枚を確認`,
      labels: '判断がラベルになる',
    },
    decision: {
      question: 'P(問題) ≥ しきい値？',
      yes: 'はい',
      no: 'いいえ',
      random: '10% の監査抽選に当たった？',
      flagged: 'フラグ',
      flaggedBody: '確認へ。モデルは何か問題があると考えています。',
      audit: '監査サンプル',
      auditBody: 'それでも確認へ。モデルの見逃しを捕まえるためです。',
      passed: '通過',
      passedBody: '誰も見ず、学習にも使われません。',
    },
    loop: '次のバッチは新しいモデルで採点されます。',
    sse: 'ライブ進捗：各ステージが Server-Sent Event をブラウザに送ります。スキャン画面はこれで動いています。',
    labelsTitle: '判断から学習ラベルへ',
    labelsCols: ['モデルの判定', 'あなたの判断', 'ラベル', '意味'],
    labels: [
      ['フラグ', '問題あり', '1', '捕まえた問題'],
      ['フラグ', '誤検知', '0', 'モデルの空振り'],
      ['監査サンプル', '見逃し', '1', '見逃し：モデルの誤り'],
      ['監査サンプル', '問題なし', '0', '正しく通過'],
      ['通過', '未確認', '–', '不明。学習には使わない'],
    ],
    nodes: {
      upload: {
        title: 'バッチをアップロード',
        body: '最大 100 枚の写真をブラウザにドロップし、1 回のリクエストで送ります。',
        tech: ['React', 'React Query', 'multipart/form-data'],
        code: 'frontend/src/pages/UploadPage.tsx',
        output: 'POST /api/batches',
      },
      server: {
        title: 'FastAPI が保存してキューに入れる',
        body: 'ファイルはディスクへ、バッチ 1 行と写真ごとの行はデータベースへ。バックグラウンドのワーカーがバッチを受け取ります。',
        tech: ['FastAPI', 'SQLModel', 'SQLite / PostgreSQL', 'スレッドプール'],
        code: 'backend/app/api/batches.py, backend/app/runner.py',
        output: 'キューに入ったバッチ',
      },
      gate: {
        title: 'プロファイルがチェックを選ぶ',
        body: 'ポートレートと点検写真では必要な目が違うので、そのプロファイルに必要なモデルだけを実行します。',
        tech: ['CheckRegistry'],
        code: 'backend/app/pipeline/registry.py',
        output: '順番に並んだチェックの一覧',
      },
      quality: {
        title: '画質',
        body: '鮮明さ（タイルごとのラプラシアン分散の中央値）、明るさ、黒つぶれ、白飛び、ノイズ。',
        tech: ['OpenCV', 'NumPy'],
        code: 'backend/app/pipeline/quality.py',
        output: 'blur_var, brightness, contrast, dark_clip, bright_clip, noise_sigma',
      },
      faces: {
        title: '顔と目',
        body: '顔ごとに 478 点のランドマーク。目のアスペクト比とまばたきスコアで目つぶりを、境界のランドマークで顔の見切れを判定します。',
        tech: ['MediaPipe Face Landmarker'],
        code: 'backend/app/pipeline/faces.py',
        output: 'face_count, min_ear, max_blink, max_face_cut, …',
      },
      ocr: {
        title: '撮影日時',
        body: '写真の中の文字を読み、よくある OCR の読み間違いを許容しながら日付と時刻を探します。',
        tech: ['EasyOCR', '正規表現'],
        code: 'backend/app/pipeline/ocr.py',
        output: 'has_timestamp, stamp_conf, text_boxes',
      },
      crack: {
        title: 'ひび割れネットワーク',
        body: 'コンクリートで微調整した MobileNetV3 が P(ひび割れ) を出し、Grad-CAM が見た場所を示します。',
        tech: ['PyTorch', 'MobileNetV3', 'Grad-CAM'],
        code: 'backend/app/pipeline/defects.py',
        output: 'crack_prob とヒートマップ',
      },
      features: {
        title: '1 行の数値にまとめる',
        body: '各測定値は（写真、名前、値）の行として保存され、1 つの SQL クエリで写真ごとの 1 行にピボットされます。',
        tech: ['SQL', 'pandas'],
        code: 'backend/app/meta/features.py',
        output: '特徴量ベクトル',
      },
      meta: {
        title: 'LightGBM がスコアを 1 つ出す',
        body: '勾配ブースティング木がすべての測定値を、写真に本当の問題がある確率にまとめます。SHAP が各スコアを説明します。',
        tech: ['LightGBM', 'TreeSHAP'],
        code: 'backend/app/meta/service.py',
        output: 'P(問題)',
      },
      review: {
        title: '人が判断する',
        body: 'フラグ付きの写真と監査サンプルが確認キューに入り、検出枠、ヒートマップ、スコアの理由と一緒に表示されます。',
        tech: ['React', 'キーボードショートカット'],
        code: 'frontend/src/pages/ReviewPage.tsx',
        output: '写真ごとの判断',
      },
      retrain: {
        title: '再学習して比べる',
        body: 'ラベル（重み 3 倍）がシードデータに加わります。LightGBM を学習し、ロジスティック回帰のベースラインと 5 分割交差検証で比べて、新しいバージョンとして保存します。',
        tech: ['scikit-learn', 'LightGBM', 'joblib'],
        code: 'backend/app/meta/train.py',
        output: 'モデル v2, v3, …',
      },
    },
  },

  studio: {
    nav: { newBatch: '新しいバッチ', pipeline: 'データの流れ', metrics: 'メトリクス・ラボ' },
    crumbs: { upload: '新しいバッチ', scan: 'スキャン', review: '確認', metrics: 'メトリクス・ラボ', pipeline: 'パイプライン' },
    notesTitle: 'フィールドノート',
    notesToggle: 'ノート',
    closeNotes: 'ノートを閉じる',
  },

  profiles: {
    portrait: {
      name: 'ポートレート',
      example: 'イベント写真、証明写真、プロフィール写真',
      checks: '鮮明さ、明るさ、ノイズ、目つぶり、フレームからの見切れ',
    },
    inspection: {
      name: '点検',
      example: 'コンクリート、壁、橋、現場写真',
      checks: '鮮明さ、明るさ、ノイズ、表面のひび割れ、撮影日時の欠落',
    },
  },

  upload: {
    title: 'バッチを始める',
    body: '調べる対象を選び、写真を入れて、すべての目が開くのを見てください。',
    profileLegend: '何を調べますか？',
    checksLabel: 'チェック',
    drop: (max: number) => `最大 ${max} 枚の写真をここにドロップ、または`,
    choose: 'ファイルを選択',
    ready: (n: number) => `${n} 枚の写真を準備しました`,
    clear: 'クリア',
    scan: (n: number) => (n ? `${n} 枚をスキャン` : '写真をスキャン'),
    uploading: 'アップロード中…',
    demo: (profile: string) => `${profile}のデモを試す`,
    starting: '開始しています…',
    recent: '最近のバッチ',
    none: 'まだバッチはありません。デモバッチがスキャンを見る一番の近道です。',
    flaggedOf: (flagged: number, total: number, reviewed: number) =>
      `${total} 枚中 ${flagged} 枚にフラグ、${reviewed} 枚確認済み`,
    scanning: (done: number, total: number) => `スキャン中 ${done}/${total}`,
    failed: '失敗',
    scanView: 'スキャン',
    reviewQueue: '確認',
    demoTip: '問題があらかじめ分かっている 24 枚の写真。Argus の判定を正解と比べられます。',
  },

  scan: {
    progress: (done: number, total: number) => `${total} 枚中 ${done} 枚をスキャン`,
    flagged: (n: number) => `${n} 枚にフラグ`,
    waiting: '目を覚ましています…',
    looking: '確認中',
    photo: (n: number) => `写真 ${n}`,
    sheet: 'コンタクトシート',
    legend: { waiting: '待機', scanning: '確認中', fine: '問題なし', flagged: 'フラグ' },
    failed: 'このバッチの処理に失敗しました。もう一度アップロードし、2 回失敗した場合はサーバーのログを確認してください。',
    doneTitle: 'すべての目が見終えました。',
    doneBody: (flagged: number, audit: number) =>
      `${flagged} 枚にフラグ、${audit} 枚を監査用に無作為に選びました。監査でモデルの見逃しが分かります。`,
    review: (n: number) => `${n} 枚を確認する`,
    stageTip: '各チェックはプロファイルが必要とするときだけ実行されます。',
  },

  review: {
    loading: '確認キューを読み込み中…',
    empty: 'このバッチに確認する写真はありません。',
    back: 'バッチ一覧へ',
    progress: (done: number, total: number) => `${total} 枚中 ${done} 枚確認済み`,
    flaggedTitle: '確認が必要',
    flaggedBody: 'モデルはこの写真に問題があると考えています。正しいでしょうか？',
    auditTitle: '監査サンプル',
    auditBody: 'フラグはありませんが、モデルの見逃しを調べるために無作為に選ばれました。',
    score: '問題スコア',
    threshold: (t: string) => `しきい値 ${t}`,
    drivers: 'スコアの理由',
    driversTip: 'SHAP 値：それぞれの測定値がこの写真のスコアを上げた（問題寄り）か下げた（問題なし寄り）かの大きさ。',
    towardIssue: '問題寄り',
    towardFine: '問題なし寄り',
    keys: 'J / K 次・前',
    heatmap: (on: boolean) => `H ヒートマップ ${on ? 'オン' : 'オフ'}`,
    complete: 'キュー完了。あなたの判断が学習データになりました。',
    toMetrics: 'メトリクス・ラボで再学習',
    queue: '確認キュー',
    reviewed: '確認済み',
  },

  decisions: {
    confirmed: '問題あり',
    false_alert: '誤検知',
    missed: '見逃し',
    ok: '問題なし',
  },

  metrics: {
    title: 'メトリクス・ラボ',
    body: 'しきい値は誤検知と見逃しのトレードオフです。見逃しのコストを指定すると、合計コストが最も低いしきい値を提案します。',
    evaluateOn: '評価に使うデータ',
    seed: (n: number) => `シードデータの交差検証（${n}）`,
    reviewed: (n: number) => `あなたの確認結果（${n}）`,
    empty: 'まだ確認済みの写真がありません。バッチを確認してから戻ってきてください。',
    thresholdLabel: 'このスコア以上の写真にフラグ',
    costLabel: '見逃し 1 件のコスト',
    costValue: (k: number) => `誤検知 ${k} 件分`,
    suggestion: '最低コストのしきい値',
    useSuggestion: '提案を使う',
    apply: 'しきい値を適用',
    applying: '適用中…',
    applied: '適用しました。未確認の写真のフラグを更新しました。',
    precision: '適合率',
    recall: '再現率',
    f1: 'F1 スコア',
    curve: '適合率–再現率曲線',
    curveX: '再現率（捕まえた問題）',
    curveY: '適合率（正しかったフラグ）',
    matrix: {
      tp: ['捕まえた問題', 'フラグあり、本当に問題'],
      fp: ['誤検知', 'フラグあり、実は問題なし'],
      fn: ['見逃し', 'フラグなし、本当は問題'],
      tn: ['正しく通過', 'フラグなし、問題なし'],
    },
    versions: 'モデルのバージョン',
    versionsBody: '再学習では、あなたの判断（重み 3 倍）をシードデータに加えます。AUC と AP は 5 分割交差検証の値で、高いほど良好です。',
    retrain: '確認結果で再学習',
    retraining: '再学習中…',
    cols: ['バージョン', '学習行数', '確認由来', 'LightGBM AUC / AP', 'ベースライン AUC / AP', 'しきい値'],
    active: '使用中',
    plain: {
      title: (t: string) => `しきい値 ${t} のとき、ひとことで言うと`,
      flagged: (total: number) => `枚（${total} 枚中）に確認用のフラグが立つ`,
      right: '枚は本当に問題がある（フラグのうち）',
      caught: (issues: number) => `枚の問題を捕まえる（本当の問題 ${issues} 枚中）`,
      missed: '枚の本当の問題がフラグなしですり抜ける',
      falseAlerts: '枚の問題のない写真に誤ってフラグが立つ',
    },
    per100Title: '写真 100 枚あたり',
    per100Body: '1 マスが 1 枚の写真。このしきい値で何が起きたかで色分けしています。',
    histTitle: 'スコアの分布',
    histBody: '線より上の棒は本当に問題がある写真、下の棒は問題のない写真の数です。しきい値より右はすべてフラグが立ち、重なった部分で間違いが起きます。',
    histAxis: '問題スコア',
    histIssue: '本当の問題',
    histFine: '問題なし',
    binTip: (from: string, to: string, issue: number, fine: number) => `スコア ${from}–${to}：問題 ${issue} 枚、問題なし ${fine} 枚`,
    costTitle: 'しきい値ごとの合計コスト',
    costBody: (k: number) => `コスト = 誤検知 + ${k} × 見逃し。最も低い点が提案するしきい値です。`,
    costTip: (t: string, c: number) => `しきい値 ${t}：コスト ${c}`,
    you: '現在',
    best: '最小',
    vsBaseline: 'ベースライン比',
    tips: {
      precision: 'フラグを立てた写真のうち、本当に問題があった割合。TP ÷ (TP + FP)。',
      recall: '本当に問題があった写真のうち、捕まえた割合。TP ÷ (TP + FN)。',
      f1: '適合率と再現率の調和平均。両方が高いときだけ高くなります。',
      threshold: '問題スコアがこの値以上の写真に、確認用のフラグが立ちます。',
      cost: '見逃しを 1 件防ぐために許せる誤検知の件数。最も安いしきい値を探すのに使います。',
      auc: 'ROC-AUC：無作為に選んだ問題のある写真が、問題のない写真より高いスコアになる確率。0.5 は当て推量、1 は完璧。',
      ap: '平均適合率：適合率–再現率曲線の下の面積。',
      curve: '各点がひとつのしきい値です。右へ行くほど多くの問題を捕まえますが、問題のない写真へのフラグも増えがちです。',
    },
  },

  features: {
    blur_var: '鮮明さ',
    brightness: '明るさ',
    contrast: 'コントラスト',
    dark_clip: '黒つぶれ',
    bright_clip: '白飛び',
    noise_sigma: 'ノイズ',
    face_count: '検出した顔',
    face_area: '顔の大きさ',
    face_offset: '顔の中心ずれ',
    min_ear: '目の開き',
    max_blink: 'まばたきスコア',
    max_face_cut: '顔の見切れ',
    text_boxes: '文字領域',
    ocr_conf_mean: '文字の信頼度',
    has_timestamp: '日時の有無',
    stamp_conf: '日時の信頼度',
    crack_prob: 'ひび割れ確率',
  },

  stages: {
    quality: '画質',
    faces: '顔と目',
    ocr: '撮影日時（OCR）',
    crack: 'ひび割れネットワーク',
    meta: '問題スコア',
  },

  reasons: {
    Blurry: 'ブレ・ボケ',
    Underexposed: '露出不足',
    Overexposed: '露出オーバー',
    Noisy: 'ノイズ',
    'No face detected': '顔が見つからない',
    'Eyes closed': '目つぶり',
    'Face cut off': '顔の見切れ',
    'Timestamp missing': '撮影日時なし',
    'Timestamp unreadable': '撮影日時が読めない',
    'Crack detected': 'ひび割れ',
  },

  notes: {
    pipeline: [
      {
        name: 'Server-Sent Events',
        formula: 'GET /api/batches/{id}/events',
        body: '1 本の長い HTTP レスポンスで、サーバーがステージごとにイベントを送ります。再接続したブラウザには履歴が再送されます。',
      },
      {
        name: 'なぜメタモデルか',
        formula: 'P(問題) = f(17 の測定値)',
        body: '単独のルールはもろい。暗い写真でも問題ないことがあります。モデルは測定値の組み合わせ方を学びます。',
      },
      {
        name: '学習と本番で同じコード',
        formula: 'analyze() → スクリプトとアプリ',
        body: 'シードデータもアップロードされた写真も同じ関数を通るので、モデルが違う方法で計算された特徴量を見ることはありません。',
      },
    ],
    upload: [
      {
        name: 'プロファイルがパイプラインを決める',
        formula: 'ポートレート = 画質 + 顔\n点検 = 画質 + OCR + ひび割れ',
        body: '写真の種類に必要なチェックだけを実行するので、CPU 推論が速く、無関係な特徴量もモデルに入りません。',
      },
      {
        name: '合成シードデータ',
        formula: 'きれいな写真 → ボケ | 暗い | 白飛び | ノイズ | 切り取り',
        body: 'まだ誰も確認していない段階では、意図的に劣化させた写真でスコアモデルを学習します。正解が分かっているからです。',
      },
      {
        name: 'バッチの上限',
        formula: '≤ 100 ファイル、各 ≤ 15 MB',
        body: 'バッチはバックグラウンドのワーカーが一件ずつ処理し、進捗は Server-Sent Events でブラウザに流れます。',
      },
    ],
    scan: [
      {
        name: '鮮明さ',
        formula: 'median(タイルごとの Var(∇²I))',
        body: 'ラプラシアンの分散が小さいほど硬いエッジが少なく、たいていはボケを意味します。',
      },
      {
        name: '目のアスペクト比',
        formula: 'EAR = (‖p₂−p₆‖ + ‖p₃−p₅‖) / 2‖p₁−p₄‖',
        body: 'MediaPipe のまばたきスコアと組み合わせます。0.15 未満で目を閉じていると判定します。',
      },
      {
        name: 'ひび割れネットワーク',
        formula: 'MobileNetV3-small → P(ひび割れ)',
        body: 'ImageNet で事前学習したネットワークに新しい出力層を付け、コンクリート写真で微調整しました。Grad-CAM で見た場所が分かります。',
      },
      {
        name: '問題スコア',
        formula: 'P(問題) = LightGBM(特徴量)',
        body: '勾配ブースティング木がすべての測定値をひとつの確率にまとめます。しきい値以上でフラグが立ちます。',
      },
      {
        name: '監査サンプル',
        formula: 'フラグなし写真の 10%',
        body: '無作為に選んで確認に回すので、見逃しを見つけ、再現率を測れます。',
      },
    ],
    review: [
      {
        name: '判断からラベルへ',
        formula: '問題あり・見逃し → 1\n誤検知・問題なし → 0',
        body: 'それぞれの判定が、次のモデルの学習ラベルとして保存されます。',
      },
      {
        name: 'SHAP による説明',
        formula: 'f(x) = φ₀ + Σᵢ φᵢ',
        body: 'スコアは基準値と、測定値ごとの寄与の和に分解されます。赤は問題寄り、緑は問題なし寄りです。',
      },
      {
        name: 'Grad-CAM ヒートマップ',
        formula: 'L = ReLU(Σₖ αₖ Aᵏ)',
        body: '明るい部分ほどひび割れネットワークにとって重要でした。H キーで切り替えられます。',
      },
      {
        name: 'キーボード',
        formula: 'C / F フラグ   M / O 監査   J / K 移動',
        body: '確認者は何百枚も扱うので、すべての操作にキーがあります。',
      },
    ],
    metrics: [
      {
        name: '適合率と再現率',
        formula: 'P = TP / (TP + FP)\nR = TP / (TP + FN)',
        body: '適合率は確認者の時間を、再現率は見逃しを守ります。しきい値を上げると、たいてい再現率と引き換えに適合率が上がります。',
      },
      {
        name: 'しきい値のコスト',
        formula: 'cost(t) = FP(t) + k · FN(t)',
        body: 'スライダーで k を決めると、Argus はすべてのしきい値を調べて最も安いものを提案します。',
      },
      {
        name: '交差検証',
        formula: 'StratifiedKFold(5)、out-of-fold スコア',
        body: 'シードデータのスコアはすべて、その写真を学習中に見ていないモデルが出したものです。',
      },
      {
        name: 'ベースライン',
        formula: 'LightGBM 対 ロジスティック回帰',
        body: '単純なモデルが同じくらい良ければ、複雑なモデルは役目を果たしていません。両方をバージョンごとに記録します。',
      },
    ],
  },
}

export default ja
