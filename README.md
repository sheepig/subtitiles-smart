# Subtitles Smart

A smart subtitles merger for video files and local translation. It is useful when you want to learn a new language, it's better to learn a complete sentence. Then you can use other tools such as substrs to turn a video into anki decks.

LLM API alse support if you want it more accurate. Persional API key is needed and it won't be send to any third party. (The project is open source you could check it by yourself :)

# Features

- [x] Subtitles merger (Locally and LLM-API)
- [x] Local translation
- [x] LLM translation
- [x] Subtitle cleaning with customizable regex patterns
- [x] Persistent configuration storage

## Configuration Storage

All application settings are stored in Electron's userData directory:

- **macOS**: `~/Library/Application Support/subtitles-smart/config.json`
- **Windows**: `%APPDATA%/subtitles-smart/config.json`
- **Linux**: `~/.config/subtitles-smart/config.json`

The configuration includes:
- Language preferences
- Merge settings (max merge count, max gap between subtitles)
- Clean patterns (built-in and custom regex)
- LLM API credentials (stored locally, never sent to third parties)
- Translation model paths

## Subtitles merger

Local model: Japanese and English support only.

**Merge Settings:**
- **Max Merge Count**: Maximum number of subtitle entries to merge (default: 3)
- **Max Gap**: Maximum time gap (in milliseconds) between subtitles to allow merging (default: 3000ms)

**Built-in Clean Patterns:**
The app includes 6 built-in patterns to remove common subtitle metadata:
1. HTML tags: `<[^>]*>`
2. ASS style tags: `\{\[^}]*\}`
3. Music notes: `♪`
4. Square brackets content: `\[.*?\]`
5. Half-width parentheses: `\(.*?\)` (sound effects)
6. Full-width parentheses: `（.*?）` (Japanese subtitles)

You can customize or remove these patterns in Settings.

## Translation

Local transcription: you need to download [Xenova/nllb-200-distilled-600M](https://huggingface.co/Xenova/nllb-200-distilled-600M/tree/main/onnx) to enable it.

File need to be downloaded: 
- special_tokens_map.json
- sentencepiece.bpe.model (or it could be vocab.json/merges.txt)
- tokenizer_config.json
- tokenizer.json
- xx.encoder_model.onnx
- xx.decoder_model.onnx

The last two files are the model files, you need to chose a encode model and a decoder model, for example 'encoder_model.onnx + decoder_model.onnx'. If it takes too much space in your computer, you may chose smaller ones (encoder_model_fp16.onnx+decoder_model_fp16.onnx). There are alse merged models (decoder_model_merged.onnx,ecoder_model_merged_fp16.onnx) which are more smaller but alse less accurate.

Put all the files in the same directory '/Users/yourname/models/nllb-200-distilled-600M/', then fill the absolute path name in setting.