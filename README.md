# חדר עריכה

כל סרטון שקלוד קוד עורך לך נפתח לבד בחדר עריכה פשוט בעברית. מה שצריך את קלוד, שולחים לו בלחיצה אחת. כתוביות וקריינות מתקנים בעצמך, מיד, בלי לחכות לו. בסוף מורידים סרטון אחד שלם.

## התקנה

מדביקים בקלוד קוד את המשפט הזה:

> תתקין לי את התוסף חדר עריכה מ-https://github.com/claodeamar-eng/heder-arikha

קלוד מתקין הכול לבד. אחר כך פותחים שיחה חדשה, ומבקשים מקלוד לערוך סרטון כרגיל.

## מה יש בחדר

- **תיקונים לקלוד:** עוצרים על רגע, על קטע, על סצנה או על כל הסרטון, וכותבים מה לשנות. אפשר ללחוץ על המקום בתמונה, לצרף קובץ, ולכתוב חופשי.
- **כתוביות:** מתקנים מילה שגויה בעצמך, והשינוי מופיע בסרטון מיד. בלי סבב לקלוד ובלי לחכות.
- **באצבעות על הסרטון:** גוררים כתוביות למקום אחר וצובטים כדי להגדיל. גוררים כותרת או לוגו שקלוד שם, וצובטים את התמונה כדי לבקש זום.
- **קריינות:** מקליטים את הקול שלך על הסרטון, ובוחרים מה קורה לקול המקורי: נשאר, מונמך או מושתק.
- **סרטון חדש מהגלריה:** מעלים סרטון משלך, כותבים מה לעשות איתו, וקלוד עורך.
- **שלח לקלוד:** כל התיקונים יוצאים יחד. קלוד מתקן, והגרסה החדשה נכנסת לחדר עם הסבר ליד כל תיקון.
- **הסרטון מוכן:** החדר מחבר את הסרטון, הכתוביות והקריינות לקובץ אחד, ושומר אותו בתיקייה "מוכנים".
- **מסך מלא**, לצפייה ולעריכה.
- **הגדרות, פעם אחת:** לוגו, צבעי מותג, פונטים, סגנון כתוביות, סגנון עריכה, כללים קבועים ומילון. קלוד עובד לפיהם בכל סרטון.

הכול רץ על המחשב שלך. הסרטונים לא עולים לשום מקום, ואין הרשמה.

## דרישות

Node 18 ומעלה ו-ffmpeg. אם חסר משהו, קלוד מתקין אותו בהתקנה.

---

## For Claude: how to install this for the user

1. `claude plugin marketplace add claodeamar-eng/heder-arikha`
2. `claude plugin install heder-arikha@heder-arikha --scope user`
3. Check `node -v` (18 or newer) and `ffmpeg -version`. The room needs both. If one is missing, tell the user in one sentence what you're adding and install it: Node (Windows: `winget install OpenJS.NodeJS.LTS`, Mac: `brew install node`), ffmpeg (Windows: `winget install Gyan.FFmpeg`, Mac: `brew install ffmpeg`). On Windows, open a new terminal afterwards so the new tools are found.
4. Tell the user, in Hebrew, to open a new Claude Code session (or run `/reload-plugins`), and that from now on every video you edit opens in חדר עריכה.

Updates: `claude plugin marketplace update heder-arikha` then `claude plugin update heder-arikha@heder-arikha`.

Fonts: Assistant, SIL Open Font License 1.1 (`fonts/OFL.txt`).
