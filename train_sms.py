"""Train the English spam signal and write private, held-out evaluation rows to a specified file."""
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path

from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from sklearn.svm import LinearSVC

with zipfile.ZipFile(sys.argv[1]) as archive:
    data = archive.read("SMSSpamCollection").decode("utf-8")
unique = {}
for label, text in csv.reader(io.StringIO(data), delimiter="\t", quoting=csv.QUOTE_NONE):
    # Keep repeated templates with different phone numbers and URLs out of the holdout.
    key = re.sub(r"https?://\S+|www\.\S+|\d+", " ", text.lower())
    key = re.sub(r"[\W_]+", " ", key).strip()
    unique.setdefault(key, (text, int(label == "spam")))
rows = list(unique.values())
train, holdout = train_test_split(rows, test_size=.2, random_state=44, stratify=[y for _, y in rows])
vec = TfidfVectorizer(analyzer="char", ngram_range=(2, 4), sublinear_tf=True, min_df=3, max_features=14000)
x = vec.fit_transform([s for s, _ in train])
clf = CalibratedClassifierCV(LinearSVC(class_weight="balanced", random_state=44), cv=4, ensemble=False)
clf.fit(x, [y for _, y in train])
fold = clf.calibrated_classifiers_[0]
cal = fold.calibrators[0]
model = dict(terms=vec.get_feature_names_out().tolist(), idf=vec.idf_.round(7).tolist(),
             w=fold.estimator.coef_[0].round(7).tolist(), bias=float(fold.estimator.intercept_[0]),
             a=float(cal.a_), b=float(cal.b_))
Path("sms-model.mjs").write_text("export default " + json.dumps(model, separators=(",", ":")) + ";\n")
Path(sys.argv[2]).write_text(json.dumps(holdout))
print(len(train), "training;", len(holdout), "held out")
