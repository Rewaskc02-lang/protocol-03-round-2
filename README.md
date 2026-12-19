# ScamLens · Protocol-03 Round 2

An English, Tamil and Hindi awareness tool for checking unexpected messages, links, and payment screenshots. Built from scratch for the anonymously assigned brief CV-P03-044. Interactive examples are synthetic. The English text classifier also uses public research data.

## Try the app

Open the [GitHub Pages demo](https://rewaskc02-lang.github.io/protocol-03-round-2/). Choose Message, Link, or Screenshot, then select **Try a sample**. Paste a whole address into the message field to inspect its hostname. Paste, drop, or choose a screenshot to extract its text on device with English, Tamil and Hindi OCR. Open History from the header or the navigation menu to see recent checks. On first use the browser downloads the OCR engine and language models.

To run locally, use `python3 -m http.server 8080` in this directory and open `http://localhost:8080`. The browser demo requires no account, API key, or server-side model. Use a current browser. The sample receipt is generated in the browser and has no real account contents.

## Implementation

- Messages use character TF-IDF with a sigmoid-calibrated linear SVM. Short messages and text with weak vocabulary coverage receive an uncertain result.
- URLs are parsed as text and screened with an XGBoost model trained on simulated structural patterns. It highlights addresses with embedded credentials or parameters pointing to another site. The app never visits URLs supplied for a scan or queries their reputation.
- Receipt OCR checks visible status and language. It cannot authenticate a receipt or confirm settlement. Explicit pending or failed status prompts the user to check their transaction history. Conditional help text about pending payments does not count as a status.
- Only the scan type, risk label, and timestamp go to browser history. The tool does not save messages, destination URLs, screenshots, or OCR contents.

## Message screening evaluation

English screening uses a calibrated linear SVM trained on 4,068 template-deduplicated messages from the [UCI SMS Spam Collection](https://doi.org/10.24432/C5CC84), Almeida and Hidalgo (2011), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Training produces derived UTF character features and numeric weights. The raw corpus is not distributed. Context rules flag direct requests for private codes and advance-fee requests. Tamil screening retains a separate model trained on synthetic examples. Hindi screening uses rules for specific warning signs and has no measured accuracy score.

On a fixed, stratified holdout of 1,017 messages, the original UI marked 0 of 117 spam messages high risk and 148 of 900 ordinary messages low risk. The revised UI marked 106 spam messages high, 3 medium, 2 uncertain and 6 low. For ordinary messages it returned 894 low, 4 medium, 2 uncertain and 0 high. The corpus measures older English SMS spam; it does not measure modern scams, Tamil accuracy, URL reputation, or payment authenticity. A low label is never a guarantee.

To reproduce, download the dataset ZIP from UCI, run `python train_sms.py sms.zip /tmp/sms-holdout.json` and then `node evaluate.mjs /tmp/sms-holdout.json`. The English model exports to `sms-model.mjs`.

## Reproduce the models and checks

Use Python 3.13 with `numpy`, `scikit-learn`, and `xgboost`. XGBoost on macOS requires the OpenMP runtime. Run `python train.py` from this directory. Run `node --test test.mjs` for offline classifier and signal checks.

Dependencies are Scikit-learn (BSD-3-Clause), XGBoost (Apache-2.0), NumPy (BSD-3-Clause) for training, and Tesseract.js (Apache-2.0) for browser OCR. Codex assisted with implementation, test fixtures, and documentation. The organizer's original brief and its originating team's details are excluded.
