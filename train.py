"""Train and export compact browser inference parameters using synthetic data."""
import itertools
import json
from pathlib import Path

import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from xgboost import XGBClassifier

# Deliberately fictional examples. Never use personal inbox content for training.
benign = [
    "Library hours are changing on Monday", "Please bring your notes to class",
    "Your parcel is ready for collection at reception", "We meet at the canteen at noon",
    "The club meeting moved to Friday", "Read chapter three before class",
    "The seminar is in room twelve", "Your appointment is Tuesday at two",
    "Your payment receipt is available in your account", "Do not share your PIN with anyone",
    "நாளை நூலகம் திறந்திருக்கும்", "வகுப்பு நேரம் மாறியுள்ளது",
    "வெள்ளிக்கிழமை கூட்டம் நடைபெறும்", "மதியம் உணவகத்தில் சந்திப்போம்",
    "உங்கள் ரசீது கணக்கில் உள்ளது", "உங்கள் கடவுச்சொல்லை யாரிடமும் பகிர வேண்டாம்",
    "பாடத்திட்டத்தை நாளை படிக்கவும்", "மருத்துவ சந்திப்பு செவ்வாய்க்கிழமை",
]
risky = [
    "Act now or your bank account will be blocked", "Send your OTP immediately to verify your account",
    "Claim a prize today and pay a processing fee", "Share your PIN to unlock payment",
    "Urgent verify your KYC or lose access", "Confirm your password to receive your refund",
    "Scan the QR and pay now to receive the deposit", "Your account is frozen click the link right away",
    "உங்கள் OTP எண்ணை உடனே அனுப்புங்கள்", "வங்கிக் கணக்கு முடக்கப்படும் இப்போதே சரிபார்க்கவும்",
    "பரிசு பெற கட்டணம் செலுத்துங்கள்", "கடவுச்சொல்லை உடனே பகிருங்கள்",
    "பணத்தை பெற இந்த QR குறியீட்டை ஸ்கேன் செய்யவும்", "கணக்கை திறக்க ரகசிய எண்ணை அனுப்பவும்",
    "அவசரம் உங்கள் வங்கி கணக்கு முடக்கப்படும்", "கட்டணம் செலுத்தாவிட்டால் கணக்கு மூடப்படும்",
]
vectorizer = TfidfVectorizer(analyzer="char", ngram_range=(2, 4), sublinear_tf=True)
messages = benign + risky
matrix = vectorizer.fit_transform(messages)
calibrated = CalibratedClassifierCV(LinearSVC(random_state=44), method="sigmoid", cv=4)
calibrated.fit(matrix, [0] * len(benign) + [1] * len(risky))
estimators = []
for fold in calibrated.calibrated_classifiers_:
    sigmoid = fold.calibrators[0]
    estimators.append({
        "weights": fold.estimator.coef_[0].round(8).tolist(),
        "bias": float(fold.estimator.intercept_[0]),
        "a": float(sigmoid.a_), "b": float(sigmoid.b_),
    })

# Simulated URL feature patterns illustrate the classifier. They do not label
# real domains or provide evidence of accuracy on the open web.
features = np.array(list(itertools.product((0, 1), repeat=7)))
labels = ((features[:, 1] + features[:, 2] + features[:, 3] >= 1) |
          (features[:, 0] + features[:, 4] + features[:, 5] + features[:, 6] >= 2))
xgb = XGBClassifier(n_estimators=24, max_depth=3, learning_rate=0.25,
                    base_score=0.5, n_jobs=1, random_state=44)
xgb.fit(features, labels.astype(int))
trees = [json.loads(tree) for tree in xgb.get_booster().get_dump(dump_format="json")]
payload = {
    "terms": {token: int(index) for token, index in vectorizer.vocabulary_.items()},
    "idf": vectorizer.idf_.round(8).tolist(), "estimators": estimators, "trees": trees,
}
Path("model.mjs").write_text("export default " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n")
