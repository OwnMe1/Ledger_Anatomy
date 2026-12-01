import sys
import json
import whisperx

def main():
    audio_file = sys.argv[1]
    output_json = sys.argv[2]
    device = "cpu"
    compute_type = "int8"
    audio = whisperx.load_audio(audio_file)
    model = whisperx.load_model("small.en", device, compute_type=compute_type, language="en")
    result = model.transcribe(audio, batch_size=8)
    model_a, metadata = whisperx.load_align_model(language_code="en", device=device)
    result = whisperx.align(result["segments"], model_a, metadata, audio, device, return_char_alignments=False)
    words = []
    for segment in result["segments"]:
        for word in segment.get("words", []):
            words.append({"word": word["word"], "start": word["start"], "end": word["end"]})
    with open(output_json, "w") as f:
        json.dump(words, f, indent=2)

if __name__ == "__main__":
    main()
