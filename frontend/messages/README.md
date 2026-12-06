# Translations

The home page, the course list and the eleven chapters are available in English, Hindi (`hi`) and Kannada (`kn`).
Everything behind "Go deeper" is English only.

Each part of the site keeps its text in `messages/<language>/<name>.json`. The three copies of a file have exactly
the same shape; only the text differs. English is the original.

| File | What it holds |
| --- | --- |
| `common.json` | menus, the step bar, chapter header and ending, share buttons |
| `home.json` | the home page |
| `course.json` | chapter titles, blurbs, things to try, one-minute takeaways, routes |
| `<chapter>.json` | everything said in that chapter |

`en/course.json` is written from `lib/course.ts` by `scripts/extract-course-messages.mjs`; edit the English there.

The languages themselves are listed in `languages.json`: the name shown in the switch, the voice code for Listen, the
alphabet (so the checker can tell what is still in English), and whether the language is `ready`. Components never
name a language: `scripts/index-messages.mjs` gathers every language's copy of each file into `messages/all/`
(made automatically, not committed), filling any gap from English. To start a language, see
[Add a language](../../CONTRIBUTING.md#add-a-language).

## Check your work

```bash
node scripts/check-messages.mjs            # every file
node scripts/check-messages.mjs attention  # one file
```

It fails if a translation has a list of a different length, or has lost a `{value}` or a link, or if a *ready*
language is missing a file or a message. It ends with how far each language has got.

## Marks inside the text

- `{name}` is a value filled in by the page, such as a number. Keep it exactly as written; move it where the sentence needs it.
- `**word**` is bold and `*word*` is emphasis. Keep the marks around the matching words.
- `[words](/course/attention)` is a link. Translate the words, never the address in brackets.

## How to translate

Write for someone with no technical background: a manager, a parent, a first-year student.

1. **Say it the way people speak.** Everyday Hindi and Kannada, not textbook or official language. Short sentences.
   If a formal word and a common word both fit, use the common one.
2. **Translate the meaning, not the words.** Re-order and re-phrase freely. An English idiom becomes a local one or plain words.
3. **Address the reader respectfully and warmly:** आप in Hindi, ನೀವು in Kannada.
4. **Keep in Latin letters:** AI, ChatGPT, Claude, Gemini, GPT, Frontier Path, WhatsApp, LinkedIn, GitHub, NumPy, Python, PDF, and web addresses.
5. **Use the English word, written in the local script, where that is what people actually say:** email (ईमेल / ಇಮೇಲ್),
   password (पासवर्ड / ಪಾಸ್‌ವರ್ಡ್), computer, internet, data, model, neuron, chat, link, copy, paste, file.
   Do not coin a pure-Hindi or pure-Kannada term nobody uses.
6. **Numbers stay as Western digits** (1, 2, 3), with local words around them.
7. **Do not add, drop or soften anything.** Same facts, same cautions, same examples, unless an example makes no sense locally
   (a currency, a place, a name): then swap in a local one of the same kind.
8. **Quotation marks:** use “ ” as in the English.

### Words to use every time

| English | Hindi | Kannada |
| --- | --- | --- |
| chapter | अध्याय | ಅಧ್ಯಾಯ |
| step | चरण | ಹಂತ |
| next / back | आगे / पीछे | ಮುಂದೆ / ಹಿಂದೆ |
| AI assistant | AI असिस्टेंट | AI ಅಸಿಸ್ಟೆಂಟ್ |
| model | मॉडल | ಮಾಡೆಲ್ |
| to guess / a guess | अंदाज़ा लगाना / अंदाज़ा | ಊಹಿಸುವುದು / ಊಹೆ |
| word | शब्द | ಪದ |
| to learn (a machine) | सीखना | ಕಲಿಯುವುದು |
| training | ट्रेनिंग | ತರಬೇತಿ |
| neuron | न्यूरॉन | ನ್ಯೂರಾನ್ |
| mistake / error | गलती | ತಪ್ಪು |
| example | उदाहरण | ಉದಾಹರಣೆ |
| answer / reply | जवाब | ಉತ್ತರ |
| question | सवाल | ಪ್ರಶ್ನೆ |
| request / prompt | अनुरोध / प्रॉम्प्ट | ಕೋರಿಕೆ / ಪ್ರಾಂಪ್ಟ್ |
| to make things up | मनगढ़ंत बातें कहना | ಕಟ್ಟುಕಥೆ ಹೇಳುವುದು |
| to check / verify | जाँचना | ಪರಿಶೀಲಿಸುವುದು |
| source | स्रोत | ಮೂಲ |
| research paper | शोध-पत्र | ಸಂಶೋಧನಾ ಪ್ರಬಂಧ |
| open (unsolved) problem | अनसुलझी समस्या | ಬಗೆಹರಿಯದ ಸಮಸ್ಯೆ |
| starter kit | स्टार्टर किट | ಸ್ಟಾರ್ಟರ್ ಕಿಟ್ |
| things to try | आज़माकर देखें | ಪ್ರಯತ್ನಿಸಿ ನೋಡಿ |
| scam / fake | ठगी / नकली | ವಂಚನೆ / ನಕಲಿ |
| privacy / private | निजता / निजी | ಗೋಪ್ಯತೆ / ಖಾಸಗಿ |
| Go deeper | और गहराई में | ಇನ್ನಷ್ಟು ಆಳಕ್ಕೆ |

## Examples that stay in English

Some demonstrations run on English text: the word-guesser learned from English nursery rhymes, the word-pieces demo
splits English words, the attention examples turn on English grammar. These stay in English, the element is marked
`lang="en"`, and the page shows the note in `common.json` → `notes.demo`. Explain around them in the reader's language.
