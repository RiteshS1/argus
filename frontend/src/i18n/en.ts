/**
 * English copy: the source dictionary. `Dict` is derived from this object,
 * so the Japanese file must provide exactly the same keys, and TypeScript
 * fails the build if a translation is missing.
 *
 * Plurals and numbers use small functions instead of a templating syntax:
 * they're type-checked and each language can order words its own way.
 */
const en = {
  langName: 'English',
  meta: { title: 'Argus: a hundred eyes on every photo' },

  common: {
    switchLanguage: 'Language',
    illustration: 'Illustration',
    loading: 'Loading…',
    openStudio: 'Open the studio',
    backToStory: 'About Argus',
  },

  nav: { what: 'The myth', how: 'How it works', concepts: 'Concepts', faq: 'FAQ' },

  hero: {
    title: 'A hundred eyes on every photo.',
    body: 'Argus checks a batch of photos for blur, bad light, closed eyes, cracks and missing timestamps. It flags the ones that need a person, and it learns from every call you make.',
    primary: 'Try the demo',
    secondary: 'See how it works',
    figure: 'Fig. 1',
    caption:
      'Four photos, one scan. The edges are a Sobel filter running in your browser. Landmarks, boxes, heatmap and scores come from Argus’s own models, run on these exact photos. Hover a photo to hold the machine view.',
    credit: 'Portraits: Unsplash. Concrete: Özgenel (2018).',
    machine: 'machine view',
    pass: 'Pass',
    flag: 'Flag',
    notes: {
      portrait: 'The face touches the frame, but the eyes are open and the photo is sharp. Weighing everything, the model passes it.',
      cut: 'Half a face in the dark. Too soft, too dark, no face found.',
      blur: 'Passed, yet the photo is soft. A real miss: the reason one in ten passes still goes to a person.',
      crack: 'Crack found, and the timestamp is cut off at the edge.',
    } as Record<string, string>,
  },

  marquee: ['OpenCV', 'MediaPipe', 'EasyOCR', 'PyTorch', 'Grad-CAM', 'LightGBM', 'SHAP', 'Human review', 'FastAPI', 'Sobel'],

  myth: {
    title: 'Named after the watchman who never fully slept.',
    story: [
      'In Greek myth, Argus Panoptes was a giant with a hundred eyes. Hera set him to guard Io because he could never be caught off guard: while some of his eyes slept, the others stayed open.',
      'Hermes finally lulled every eye to sleep with music and long stories, and the giant fell. Hera set his hundred eyes in the tail of the peacock, where they still look out today.',
    ],
    mapTitle: 'What the myth gives the software',
    map: [
      {
        myth: 'A hundred eyes',
        product: 'Many independent checks. Each photo is measured for sharpness, light, noise, faces, eyes, text and cracks, each by its own method.',
      },
      {
        myth: 'Never all asleep',
        product: 'The audit sample. One in ten unflagged photos still goes to a person, so misses get caught and recall can be measured honestly.',
      },
      {
        myth: 'Hera gives the orders',
        product: 'A human in the loop. Argus only flags. A reviewer makes the call, and those calls retrain the model.',
      },
    ],
    moral: 'The lesson from Hermes: a watchman that can be lulled into trusting itself will fail. Argus is built to be checked.',
    usesTitle: 'Where a hundred eyes help',
    uses: [
      { name: 'Event and portrait photography', body: 'Cull closed eyes, blur and cut-off faces from hundreds of shots before the client sees them.' },
      { name: 'ID and document photo intake', body: 'Turn back unusable selfies and ID photos at upload, not days later.' },
      { name: 'Infrastructure inspection', body: 'Find cracks in concrete, walls and bridges, with a heatmap of where the model looked.' },
      { name: 'Insurance and site evidence', body: 'Make sure every photo is sharp, well lit and carries a readable capture timestamp.' },
    ],
  },

  how: {
    title: 'From a folder of photos to a model that learns.',
    steps: [
      {
        name: 'Drop in a batch',
        body: 'Up to 100 photos. Pick a profile, portraits or inspection; the profile decides which checks run, so no time is wasted.',
      },
      {
        name: 'Every eye opens',
        body: 'OpenCV measures sharpness, light and noise. MediaPipe finds faces and how open each eye is. EasyOCR reads the timestamp. A PyTorch network looks for cracks.',
      },
      {
        name: 'One score per photo',
        body: 'A LightGBM model reads all the measurements together and gives the probability that the photo has a real problem. Above the threshold, it is flagged.',
      },
      {
        name: 'A person decides',
        body: 'Flagged photos and a random audit sample go to the review queue, each with boxes, a heatmap and the reasons behind its score.',
      },
      {
        name: 'Argus learns',
        body: 'Every decision becomes a label. Retrain, compare the new model with the old one, and choose the threshold that costs the least.',
      },
    ],
    visual: {
      checks: ['Sharpness', 'Light', 'Noise', 'Timestamp', 'Cracks'],
      score: 'P(issue)',
      threshold: 'threshold',
      flagged: 'Flagged',
      confirm: 'Confirm',
      falseAlert: 'False alert',
      loop: ['Decision', 'Label', 'Retrain', 'New model'],
    },
  },

  concepts: {
    title: 'The ideas inside',
    cvTitle: 'Computer vision',
    cvIntro: 'Fast, explainable measurements first; a neural network only where a rule cannot work.',
    hitlTitle: 'Human in the loop',
    hitlIntro: 'The model proposes, people decide, and their decisions become the next training set.',
    cv: [
      {
        name: 'Sharpness',
        formula: 'blur = median over tiles of Var(∇²I)',
        body: 'The Laplacian swings hard at edges. A blurred photo has soft edges, so the variance collapses. Argus takes the median over tiles so one crisp timestamp cannot make a soft photo look sharp.',
      },
      {
        name: 'Eye openness',
        formula: 'EAR = (‖p₂−p₆‖ + ‖p₃−p₅‖) / 2‖p₁−p₄‖',
        body: 'Six landmarks around each eye. Height over width falls toward zero as the eye closes; below 0.15 the eye counts as shut.',
      },
      {
        name: 'Noise',
        formula: 'σ = √(π/2) · Σ|I ∗ N| / 6(W−2)(H−2)',
        body: 'Immerkær’s estimate: a small kernel N cancels smooth image content, so what is left is mostly sensor noise.',
      },
      {
        name: 'Where the model looked',
        formula: 'L = ReLU(Σₖ αₖ Aᵏ)',
        body: 'Grad-CAM weights each feature map of the crack network by its gradient, giving a heatmap over the photo that a reviewer can check.',
      },
    ],
    hitl: [
      {
        name: 'Flags, not verdicts',
        formula: 'confirmed, missed → 1   false alert, fine → 0',
        body: 'Argus never deletes or rejects anything. A person decides, and the decision is stored as a training label.',
      },
      {
        name: 'Audit sampling',
        formula: 'P(review | not flagged) = 0.10',
        body: 'Without checking some unflagged photos you can never see what the model misses. The audit sample makes recall measurable.',
      },
      {
        name: 'Cost-aware threshold',
        formula: 'cost(t) = FP(t) + k · FN(t)',
        body: 'Tell Argus how much worse a miss is than a false alert, and it finds the threshold with the lowest total cost.',
      },
      {
        name: 'Retraining',
        formula: 'weight = 3 for human labels',
        body: 'Reviewed photos count three times as much as synthetic seed data. Every new model is cross-validated against a simple baseline.',
      },
    ],
    resultsTitle: 'Measured, not promised',
    results: [
      { value: '0.9985', label: 'crack model precision on 4,058 held-out images' },
      { value: '0.998', label: 'crack model recall on the same images' },
      { value: '0.933', label: 'inspection score ROC-AUC, 5-fold cross-validation' },
    ],
    resultsNote: 'The crack dataset is known to be easy. The seed data for the score model has borderline cases and 5% label noise on purpose, so its numbers are realistic.',
  },

  faq: {
    title: 'Questions',
    items: [
      {
        q: 'Is the demo data real?',
        a: 'The crack photos come from a public dataset (Özgenel, 2018, CC BY 4.0) and the portraits from Labeled Faces in the Wild. Blur, darkness, glare and noise were added on purpose, including borderline cases, so the numbers are not too good to be true.',
      },
      {
        q: 'Does it need a GPU?',
        a: 'No. Everything runs on CPU in a single container on Google Cloud Run. The crack network is a small MobileNetV3.',
      },
      {
        q: 'Why put LightGBM on top of the checks?',
        a: 'Each check is noisy alone: a dark photo can be fine, a slightly soft one can be a miss. Gradient-boosted trees learn how the measurements combine. Every retrain also scores a logistic-regression baseline, so you can see whether the extra complexity pays off.',
      },
      {
        q: 'Are my photos stored?',
        a: 'Uploads live only on the running server and disappear when it scales down. Nothing is sent to a third party.',
      },
      {
        q: 'Why does the first visit take a while?',
        a: 'The server sleeps when nobody is using it. Waking up and loading the models takes about 15 seconds.',
      },
      {
        q: 'Can I use it in Japanese?',
        a: 'Yes. Argus picks English or Japanese from your browser language, and you can switch at any time in the top-right corner.',
      },
    ],
  },

  footer: {
    cta: 'Give your next batch a hundred eyes.',
    studio: 'Studio',
    source: 'Source',
    sourceCode: 'Code on GitHub',
    docs: 'How it is built',
    credits: 'Data: Özgenel (2018, CC BY 4.0), Labeled Faces in the Wild, MediaPipe Face Landmarker. Hero portraits: Unsplash.',
    builtBefore: 'Built with Ramen and Chai by ',
    builtAfter: '',
  },

  pipeline: {
    title: 'How a photo flows through Argus',
    body: 'Follow a batch from your upload to a decision, and back into the model. Click any step to see the stack and the code behind it.',
    live: (n: number) => `Edge numbers come from your latest finished batch (${n} photos).`,
    example: 'Edge numbers show an example batch of 10 photos. Run a batch to see your own.',
    legend: { human: 'You', backend: 'Server', cv: 'Computer vision', ml: 'Machine learning', decide: 'Decision' },
    stack: 'Stack',
    code: 'In the code',
    output: 'Produces',
    lanes: { portrait: 'Portrait lane', inspection: 'Inspection lane' },
    edges: {
      photos: (n: number) => `${n} photos`,
      oneByOne: 'one photo at a time',
      features: '17 measurements per photo',
      score: 'a probability from 0 to 1',
      toReview: (n: number) => `${n} to review`,
      labels: 'verdicts become labels',
    },
    decision: {
      question: 'P(issue) ≥ threshold?',
      yes: 'yes',
      no: 'no',
      random: 'Picked by the 10% audit draw?',
      flagged: 'Flagged',
      flaggedBody: 'Goes to review: the model thinks something is wrong.',
      audit: 'Audit sample',
      auditBody: 'Goes to review anyway, to catch what the model misses.',
      passed: 'Passed',
      passedBody: 'Nobody looks at it, and it is not used for training.',
    },
    loop: 'The next batch is scored by the new model.',
    sse: 'Live progress: every stage sends a server-sent event to your browser. That is what moves the scan view.',
    labelsTitle: 'From a verdict to a training label',
    labelsCols: ['Model said', 'You said', 'Label', 'What it means'],
    labels: [
      ['Flagged', 'Confirmed issue', '1', 'a caught problem'],
      ['Flagged', 'False alert', '0', 'the model cried wolf'],
      ['Audit sample', 'Missed issue', '1', 'a miss: the model was wrong'],
      ['Audit sample', 'Looks fine', '0', 'correctly passed'],
      ['Passed', 'not reviewed', '–', 'unknown, never trained on'],
    ],
    nodes: {
      upload: {
        title: 'You upload a batch',
        body: 'Up to 100 photos, dropped in the browser and sent in one request.',
        tech: ['React', 'React Query', 'multipart/form-data'],
        code: 'frontend/src/pages/UploadPage.tsx',
        output: 'POST /api/batches',
      },
      server: {
        title: 'FastAPI stores and queues',
        body: 'Files go to disk; one batch row and one row per photo go to the database. A background worker picks the batch up.',
        tech: ['FastAPI', 'SQLModel', 'SQLite / PostgreSQL', 'thread pool'],
        code: 'backend/app/api/batches.py, backend/app/runner.py',
        output: 'a queued batch',
      },
      gate: {
        title: 'The profile picks the checks',
        body: 'Portraits and inspection photos need different eyes, so only the models a profile needs are run.',
        tech: ['CheckRegistry'],
        code: 'backend/app/pipeline/registry.py',
        output: 'an ordered list of checks',
      },
      quality: {
        title: 'Image quality',
        body: 'Sharpness (median Laplacian variance over tiles), brightness, crushed shadows, blown highlights and noise.',
        tech: ['OpenCV', 'NumPy'],
        code: 'backend/app/pipeline/quality.py',
        output: 'blur_var, brightness, contrast, dark_clip, bright_clip, noise_sigma',
      },
      faces: {
        title: 'Faces and eyes',
        body: '478 landmarks per face. The eye aspect ratio and blink score tell closed eyes; landmarks at the border tell a cut-off face.',
        tech: ['MediaPipe Face Landmarker'],
        code: 'backend/app/pipeline/faces.py',
        output: 'face_count, min_ear, max_blink, max_face_cut, …',
      },
      ocr: {
        title: 'Capture timestamp',
        body: 'Reads the text in the photo and looks for a date and time, tolerating common OCR misreads.',
        tech: ['EasyOCR', 'regular expressions'],
        code: 'backend/app/pipeline/ocr.py',
        output: 'has_timestamp, stamp_conf, text_boxes',
      },
      crack: {
        title: 'Crack network',
        body: 'A MobileNetV3 fine-tuned on concrete gives P(crack); Grad-CAM shows where it looked.',
        tech: ['PyTorch', 'MobileNetV3', 'Grad-CAM'],
        code: 'backend/app/pipeline/defects.py',
        output: 'crack_prob + a heatmap',
      },
      features: {
        title: 'One row of numbers',
        body: 'Each measurement is stored as a (photo, name, value) row, then one SQL query pivots them into a single row per photo.',
        tech: ['SQL', 'pandas'],
        code: 'backend/app/meta/features.py',
        output: 'a feature vector',
      },
      meta: {
        title: 'LightGBM gives one score',
        body: 'Gradient-boosted trees combine every measurement into the probability that the photo has a real problem. SHAP explains each score.',
        tech: ['LightGBM', 'TreeSHAP'],
        code: 'backend/app/meta/service.py',
        output: 'P(issue)',
      },
      review: {
        title: 'A person decides',
        body: 'Flagged photos and the audit sample go to the review queue, with boxes, heatmaps and the reasons behind each score.',
        tech: ['React', 'keyboard shortcuts'],
        code: 'frontend/src/pages/ReviewPage.tsx',
        output: 'a verdict per photo',
      },
      retrain: {
        title: 'Retrain and compare',
        body: 'Labels (weighted 3×) join the seed data. LightGBM is trained and compared with a logistic-regression baseline using 5-fold cross-validation, then saved as a new version.',
        tech: ['scikit-learn', 'LightGBM', 'joblib'],
        code: 'backend/app/meta/train.py',
        output: 'model v2, v3, …',
      },
    } as Record<string, { title: string; body: string; tech: string[]; code: string; output: string }>,
  },

  studio: {
    nav: { newBatch: 'New batch', pipeline: 'How it flows', metrics: 'Metrics lab' },
    crumbs: { upload: 'new batch', scan: 'scan', review: 'review', metrics: 'metrics lab', pipeline: 'pipeline' },
    notesTitle: 'Field notes',
    notesToggle: 'Notes',
    closeNotes: 'Close notes',
  },

  profiles: {
    portrait: {
      name: 'Portraits',
      example: 'Event photos, ID photos, headshots',
      checks: 'Sharpness, light, noise, closed eyes, faces cut off by the frame',
    },
    inspection: {
      name: 'Inspection',
      example: 'Concrete, walls, bridges, site photos',
      checks: 'Sharpness, light, noise, surface cracks, missing capture timestamp',
    },
  },

  upload: {
    title: 'Start a batch',
    body: 'Pick what you are checking, drop in your photos, and watch every eye open.',
    profileLegend: 'What are you checking?',
    checksLabel: 'Checks',
    drop: (max: number) => `Drop up to ${max} photos here, or`,
    choose: 'choose files',
    ready: (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'} ready`,
    clear: 'Clear',
    scan: (n: number) => (n ? `Scan ${n} ${n === 1 ? 'photo' : 'photos'}` : 'Scan photos'),
    uploading: 'Uploading…',
    demo: (profile: string) => `Try the ${profile.toLowerCase()} demo`,
    starting: 'Starting…',
    recent: 'Recent batches',
    none: 'No batches yet. A demo batch is the quickest way to see a scan.',
    flaggedOf: (flagged: number, total: number, reviewed: number) =>
      `${flagged} flagged of ${total}, ${reviewed} reviewed`,
    scanning: (done: number, total: number) => `Scanning ${done}/${total}`,
    failed: 'Failed',
    scanView: 'Scan',
    reviewQueue: 'Review',
    demoTip: '24 prepared photos with known problems, so you can compare Argus with the truth.',
  },

  scan: {
    progress: (done: number, total: number) => `${done} of ${total} scanned`,
    flagged: (n: number) => `${n} flagged`,
    waiting: 'Waking the eyes…',
    looking: 'Looking at',
    photo: (n: number) => `Photo ${n}`,
    sheet: 'Contact sheet',
    legend: { waiting: 'Waiting', scanning: 'Looking', fine: 'Looks fine', flagged: 'Flagged' },
    failed: 'This batch failed to process. Upload it again; if it fails twice, check the server logs.',
    doneTitle: 'Every eye has looked.',
    doneBody: (flagged: number, audit: number) =>
      `${flagged} flagged and ${audit} picked at random for an audit. The audit shows what the model misses.`,
    review: (n: number) => `Review ${n} ${n === 1 ? 'photo' : 'photos'}`,
    stageTip: 'Each check runs only when the profile needs it.',
  },

  review: {
    loading: 'Loading the review queue…',
    empty: 'Nothing to review in this batch.',
    back: 'Back to batches',
    progress: (done: number, total: number) => `${done} of ${total} reviewed`,
    flaggedTitle: 'Flagged for review',
    flaggedBody: 'The model thinks this photo has a problem. Is it right?',
    auditTitle: 'Audit sample',
    auditBody: 'Not flagged, but picked at random to check what the model misses.',
    score: 'Issue score',
    threshold: (t: string) => `threshold ${t}`,
    drivers: 'What drove the score',
    driversTip: 'SHAP values: how much each measurement pushed this photo’s score up (toward issue) or down (toward fine).',
    towardIssue: 'toward issue',
    towardFine: 'toward fine',
    keys: 'J / K next, previous',
    heatmap: (on: boolean) => `H heatmap ${on ? 'on' : 'off'}`,
    complete: 'Queue complete. Your decisions are now training data.',
    toMetrics: 'Retrain in the metrics lab',
    queue: 'Review queue',
    reviewed: 'Reviewed',
  },

  decisions: {
    confirmed: 'Confirmed issue',
    false_alert: 'False alert',
    missed: 'Missed issue',
    ok: 'Looks fine',
  },

  metrics: {
    title: 'Metrics lab',
    body: 'Every threshold trades false alerts against missed issues. Say how costly a miss is, and Argus suggests the threshold with the lowest total cost.',
    evaluateOn: 'Evaluate on',
    seed: (n: number) => `Cross-validation on seed data (${n})`,
    reviewed: (n: number) => `Your reviews (${n})`,
    empty: 'No reviewed photos yet. Review a batch, then come back.',
    thresholdLabel: 'Flag photos scoring at least',
    costLabel: 'A missed issue costs as much as',
    costValue: (k: number) => `${k} false ${k === 1 ? 'alert' : 'alerts'}`,
    suggestion: 'Lowest-cost threshold',
    useSuggestion: 'Use suggestion',
    apply: 'Apply threshold',
    applying: 'Applying…',
    applied: 'Applied. Unreviewed photos were re-flagged.',
    precision: 'Precision',
    recall: 'Recall',
    f1: 'F1 score',
    curve: 'Precision–recall curve',
    curveX: 'Recall (issues caught)',
    curveY: 'Precision (flags that were right)',
    matrix: {
      tp: ['Caught issues', 'flagged, really a problem'],
      fp: ['False alerts', 'flagged, actually fine'],
      fn: ['Missed issues', 'not flagged, really a problem'],
      tn: ['Correctly passed', 'not flagged, fine'],
    },
    versions: 'Model versions',
    versionsBody: 'Retraining adds your decisions (weighted 3×) to the seed data. AUC and AP come from 5-fold cross-validation; higher is better.',
    retrain: 'Retrain with my reviews',
    retraining: 'Retraining…',
    cols: ['Version', 'Training rows', 'From reviews', 'LightGBM AUC / AP', 'Baseline AUC / AP', 'Threshold'],
    active: 'active',
    plain: {
      title: (t: string) => `In plain words, at a ${t} threshold`,
      flagged: (total: number) => `of ${total} photos are flagged for review`,
      right: 'of those flags are real problems',
      caught: (issues: number) => `of the ${issues} real problems are caught`,
      missed: 'real problems slip through unflagged',
      falseAlerts: 'fine photos are flagged by mistake',
    },
    per100Title: 'Out of every 100 photos',
    per100Body: 'Each square is one photo, coloured by what happened to it at this threshold.',
    histTitle: 'Where the scores fall',
    histBody: 'Bars above the line count real problems, bars below count fine photos. Everything right of the threshold gets flagged; the overlap is where mistakes happen.',
    histAxis: 'issue score',
    histIssue: 'real problem',
    histFine: 'really fine',
    binTip: (from: string, to: string, issue: number, fine: number) => `Score ${from}–${to}: ${issue} real problems, ${fine} fine photos`,
    costTitle: 'Total cost at every threshold',
    costBody: (k: number) => `Cost = false alerts + ${k} × missed issues. The lowest point is the suggested threshold.`,
    costTip: (t: string, c: number) => `Threshold ${t}: cost ${c}`,
    you: 'you',
    best: 'lowest',
    vsBaseline: 'vs baseline',
    tips: {
      precision: 'Of the photos Argus flagged, the share that really had a problem. TP ÷ (TP + FP).',
      recall: 'Of the photos that really had a problem, the share Argus caught. TP ÷ (TP + FN).',
      f1: 'The harmonic mean of precision and recall: high only when both are high.',
      threshold: 'Photos whose issue score is at or above this value are flagged for review.',
      cost: 'How many false alerts you would accept to avoid one missed issue. Used to find the cheapest threshold.',
      auc: 'ROC-AUC: the chance that a random bad photo scores higher than a random good one. 0.5 is guessing, 1 is perfect.',
      ap: 'Average precision: the area under the precision–recall curve.',
      curve: 'Each point is one possible threshold. Moving right catches more issues but usually flags more good photos too.',
    },
  },

  features: {
    blur_var: 'Sharpness',
    brightness: 'Brightness',
    contrast: 'Contrast',
    dark_clip: 'Crushed shadows',
    bright_clip: 'Blown highlights',
    noise_sigma: 'Noise',
    face_count: 'Faces found',
    face_area: 'Face size',
    face_offset: 'Face off-centre',
    min_ear: 'Eye openness',
    max_blink: 'Blink score',
    max_face_cut: 'Face at frame edge',
    text_boxes: 'Text regions',
    ocr_conf_mean: 'Text confidence',
    has_timestamp: 'Timestamp found',
    stamp_conf: 'Timestamp confidence',
    crack_prob: 'Crack probability',
  } as Record<string, string>,

  stages: {
    quality: 'Image quality',
    faces: 'Faces and eyes',
    ocr: 'Timestamp (OCR)',
    crack: 'Crack network',
    meta: 'Issue score',
  } as Record<string, string>,

  /** The backend sends reasons in English; this maps them for display. */
  reasons: {} as Record<string, string>,

  notes: {
    pipeline: [
      {
        name: 'Server-Sent Events',
        formula: 'GET /api/batches/{id}/events',
        body: 'One long HTTP response; the server pushes an event at every stage. A reconnecting browser gets the history replayed.',
      },
      {
        name: 'Why a meta-model',
        formula: 'P(issue) = f(17 measurements)',
        body: 'Single rules are brittle: a dark photo can be fine. A model learns how the measurements combine.',
      },
      {
        name: 'Same code, training and serving',
        formula: 'analyze() → scripts and live app',
        body: 'Seed data and uploaded photos go through the same function, so the model never sees features computed differently.',
      },
    ],
    upload: [
      {
        name: 'Profiles gate the pipeline',
        formula: 'portrait = quality + faces\ninspection = quality + OCR + crack',
        body: 'Running only the checks a photo type needs keeps CPU inference fast and keeps irrelevant features out of the model.',
      },
      {
        name: 'Synthetic seed data',
        formula: 'clean photo → blur | dark | glare | noise | crop',
        body: 'Before anyone has reviewed anything, the score model is trained on photos degraded on purpose, so the ground truth is known.',
      },
      {
        name: 'Batch limits',
        formula: '≤ 100 files, ≤ 15 MB each',
        body: 'Batches are processed one at a time by a background worker; progress streams to the browser as server-sent events.',
      },
    ],
    scan: [
      {
        name: 'Sharpness',
        formula: 'median(Var(∇²I) per tile)',
        body: 'Low variance of the Laplacian means few hard edges, which usually means blur.',
      },
      {
        name: 'Eye aspect ratio',
        formula: 'EAR = (‖p₂−p₆‖ + ‖p₃−p₅‖) / 2‖p₁−p₄‖',
        body: 'Combined with MediaPipe’s blink score. Below 0.15, the eye counts as closed.',
      },
      {
        name: 'Crack network',
        formula: 'MobileNetV3-small → P(crack)',
        body: 'An ImageNet-pretrained network with a new head, fine-tuned on concrete photos. Grad-CAM shows where it looked.',
      },
      {
        name: 'Issue score',
        formula: 'P(issue) = LightGBM(features)',
        body: 'Gradient-boosted trees combine every measurement into one probability. At or above the threshold, the photo is flagged.',
      },
      {
        name: 'Audit sample',
        formula: '10% of unflagged photos',
        body: 'Picked at random and sent to review anyway, so misses can be found and recall measured.',
      },
    ],
    review: [
      {
        name: 'Labels from decisions',
        formula: 'confirmed, missed → 1\nfalse alert, fine → 0',
        body: 'Each verdict is stored as a training label for the next model.',
      },
      {
        name: 'SHAP explanation',
        formula: 'f(x) = φ₀ + Σᵢ φᵢ',
        body: 'The score splits into a base value plus one contribution per measurement. Red bars push toward issue, green toward fine.',
      },
      {
        name: 'Grad-CAM heatmap',
        formula: 'L = ReLU(Σₖ αₖ Aᵏ)',
        body: 'Bright areas mattered most to the crack network. Press H to toggle it.',
      },
      {
        name: 'Keyboard',
        formula: 'C / F flagged   M / O audit   J / K move',
        body: 'Reviewers handle hundreds of photos, so every action has a key.',
      },
    ],
    metrics: [
      {
        name: 'Precision and recall',
        formula: 'P = TP / (TP + FP)\nR = TP / (TP + FN)',
        body: 'Precision protects reviewers’ time; recall protects against misses. Raising the threshold usually trades recall for precision.',
      },
      {
        name: 'Cost of a threshold',
        formula: 'cost(t) = FP(t) + k · FN(t)',
        body: 'With k set by the slider, Argus scans every threshold and suggests the cheapest one.',
      },
      {
        name: 'Cross-validation',
        formula: 'StratifiedKFold(5), out-of-fold scores',
        body: 'Every score shown for seed data comes from a model that never saw that photo during training.',
      },
      {
        name: 'Baseline',
        formula: 'LightGBM vs logistic regression',
        body: 'If the simple model scores as well, the complex one has not earned its place. Both are reported for every version.',
      },
    ],
  } as Record<'upload' | 'scan' | 'review' | 'metrics' | 'pipeline', { name: string; formula: string; body: string }[]>,
}

export type Dict = typeof en
export default en
