# ScamLens · Protocol-03 Round 2

An English and Tamil awareness tool for checking unexpected messages, links, and payment screenshots. Built from scratch for the anonymously assigned brief CV-P03-044. All development examples are synthetic.

## Try the app

Open the [GitHub Pages demo](https://rewaskc02-lang.github.io/protocol-03-round-2/). Choose Message, Link, or Screenshot, then select **Try a sample**. Screenshots are read on device using the Tesseract.js English and Tamil language models. On first use the browser downloads the OCR engine and language models.

To run locally, use `python3 -m http.server 8080` in this directory and open `http://localhost:8080`. The browser demo requires no account, API key, or server-side model. Use a current browser. The sample receipt is generated in the browser and has no real account contents.

## Implementation

- Messages use character TF-IDF with a sigmoid-calibrated linear SVM. Short messages and text with weak vocabulary coverage receive an uncertain result.
- URLs are parsed as text and screened with an XGBoost model trained on simulated structural patterns. The app never visits URLs supplied for a scan or queries their reputation.
- Receipt OCR checks visible status and language. It cannot authenticate a receipt or confirm settlement. Pending or failed status prompts the user to verify independently.
- Only the scan type, risk label, and timestamp go to browser history. The tool does not save messages, destination URLs, screenshots, or OCR contents.

The models demonstrate the workflow with synthetic training examples. No real-world accuracy claim is made. A low label is never a guarantee. The two model files are `train.py` (reproduction) and `model.mjs` (browser inference parameters).

## Reproduce the models and checks

Use Python 3.13 with `numpy`, `scikit-learn`, and `xgboost`. XGBoost on macOS requires the OpenMP runtime. Run `python train.py` from this directory. Run `node --test test.mjs` for offline classifier and signal checks.

Dependencies are Scikit-learn (BSD-3-Clause), XGBoost (Apache-2.0), NumPy (BSD-3-Clause) for training, and Tesseract.js (Apache-2.0) for browser OCR. Codex assisted with implementation, test fixtures, and documentation. The organizer's original brief and its originating team's details are excluded.
