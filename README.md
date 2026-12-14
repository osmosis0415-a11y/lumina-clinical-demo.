# Lumina Clinical demo

[Open the live preview](https://osmosis0415-a11y.github.io/lumina-clinical-demo./#capture)

Use only non-sensitive printed English documents. Never enter patient information. This educational preview has no clinical backend.

## Try the workflow

1. Choose **New case** and select **Try two sample pages**, or choose non-sensitive JPEG, PNG or WebP files. **Take photo** requests a rear camera on compatible phones. Other browsers can show a file picker.
2. Check the orientation and order, then select **Review images**. Click **Read text on device** for each page you want transcribed. Check words and numbers against the original. Assign a page type and mark each page reviewed.
3. Finish the review to see the ordered page list. The separate **Case review** tab uses a fixed fictional example. It never reads the captured pages.

The app uses in-memory previews with a maximum long edge of 1600 pixels. It accepts up to 12 images of 12 MB each. Images are never uploaded by the app. Clearing the case or reloading discards them. The device camera may keep its own copy.

GitHub Pages publishes the root of main. Increment the HTML build identifier for new releases and refresh the service worker cache version when updating the offline shell.

## Recognition and correction memory

The browser verifies and loads Tesseract.js 6.0.1, its 6.0.0 core and English data via jsDelivr on first use. Images and edits stay on the device. Photos of handwriting and complex layouts may be misread. This is separate from the clinical research benchmark.

Correct a single word and choose **Remember**. Only approved English word pairs (3–32 letters) become suggestions for matching tokens. No model training, automatic replacements or numeric rules. Clear case removes images and transcripts. Reloading or choosing **Forget all** removes the dictionary. Export and import plain JSON to carry pairs between sessions. Never include identifying words. Files you download remain on your device.

## Handwriting practice

Use Try the pen on the Capture screen or Practice handwriting during page review. Label isolated English words with 3–32 letters, without names or numbers. Test a fresh example after teaching at least two distinct words. The local matcher compares downsampled shape templates and may return no match. Each suggestion requires review. This experimental tool cannot read entire handwritten pages or establish clinical accuracy.

Page images and manual text are removed on case clearing. Approved templates stay in memory across cases until deleted or reloaded. Handwriting exports contain labels and recognizable shapes. Keep these files private and import them only on a trusted device.

## Scanner v6

Select Adjust scan before transcription. Check the four estimated corners, drag them if needed, and preview shadow reduction and straightening. Border detection works best on a contrasting background. Full page keeps the whole frame. Apply scan resets that page’s review and text. Restore original recovers the source image.

During review, Find words estimates line and word boundaries for manual selection. Choose a word thumbnail to inspect the selection, test it against examples, or label it. Ruled pages, overlapping lines and connected handwriting can cause missed or merged boxes. Use manual selection when needed.

Printed OCR flags numeric tokens and readings scoring below 80. Select a flag to inspect the corresponding region on the scanned page. Scores are engine estimates. Review the entire page against the source, including unflagged text. Corrections remain opt-in suggestions.
