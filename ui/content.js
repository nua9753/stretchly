const stop = 'اگر درد تیز یا بی‌حسی داشتی، ادامه نده.'

export const ideas = [
  { id: 'lookFar', text: 'به دور نگاه کن' },
  { id: 'water', text: 'کمی آب بنوش' },
  { id: 'shoulders', text: 'شانه‌ها را رها کن' },
  { id: 'breathe', text: 'نفس بکش' },
  { id: 'blink', text: 'چند بار پلک بزن' },
  { id: 'posture', text: 'صاف بنشین' },
  { id: 'hands', text: 'دست‌ها را بکش' }
]

export const exercises = {
  water: { title: 'اول کمی آب بنوش', amount: 'چند جرعه', steps: ['لیوانت را بردار و صاف بنشین.', 'آرام و جرعه‌جرعه بنوش.', 'لیوان را برای بعد دوباره پر کن.'], care: 'تشنه نیستی؟ چند جرعه کافی است، زورکی ننوش.' },
  shoulder: { title: 'شانه‌ها را بچرخان', amount: '۱۰ بار، آرام', steps: ['صاف بایست و دست‌ها را رها کن.', 'شانه‌ها را بالا، عقب و پایین ببر.', 'عادی نفس بکش و عجله نکن.'], care: `دامنه‌ی حرکت را کوچک شروع کن. ${stop}` },
  neck: { title: 'گردن را نرم کج کن', amount: 'هر طرف ۲۰ ثانیه', steps: ['شانه‌ها را پایین نگه دار.', 'گوش را به سمت شانه ببر.', 'مکث کن و طرف دیگر را برو.'], care: `با دست به سر فشار نیاور. ${stop}` },
  chest: { title: 'سینه را باز کن', amount: '۲۰ ثانیه', steps: ['دست‌ها را پشت کمر قلاب کن.', 'شانه‌ها را عقب ببر و سینه را باز کن.', 'آرام نفس بکش و رها کن.'], care: `کمر را بیش از حد قوس نده. ${stop}` },
  arm: { title: 'ساعد را بکش', amount: 'هر دست ۱۵ ثانیه', steps: ['یک دست را صاف جلو بیاور.', 'با دست دیگر انگشت‌ها را آرام عقب بکش.', 'رها کن و دست را عوض کن.'], care: `کشش باید ملایم باشد. ${stop}` },
  stand: { title: 'بلند شو و بنشین', amount: '۱۰ بار', steps: ['روی لبه‌ی یک صندلی ثابت بنشین.', 'بدون عجله بلند شو.', 'آرام و با کنترل بنشین.'], care: 'صندلی چرخ‌دار را برای این تمرین استفاده نکن. اگر سرت گیج رفت، بنشین.' },
  eye: { title: 'چشم‌ها را استراحت بده', amount: '۲۰ ثانیه', steps: ['به چیزی حدود ۶ متر دورتر نگاه کن.', 'چند بار آرام و کامل پلک بزن.', 'نگاهت را رها کن و به صفحه برنگرد.'], care: 'اگر خستگی یا درد چشم ادامه داشت، با پزشک مشورت کن.' },
  breath: { title: 'عمیق نفس بکش', amount: '۵ نفس', steps: ['شانه‌ها را رها کن.', 'از بینی آرام نفس بگیر.', 'آرام‌تر از آن رها کن.'], care: 'اگر سرت سبک شد، به نفس کشیدن عادی برگرد.' }
}

export const sitTips = [
  ['مانیتور', 'بالایش هم‌سطح چشم، به فاصله‌ی حدود یک دست.'],
  ['کمر', 'به پشتی صندلی تکیه بده.'],
  ['پاها', 'کف هر دو پا روی زمین باشد.'],
  ['لیوان آب', 'همیشه دم دستت باشد.']
]

const moves = Object.keys(exercises).filter(name => name !== 'water')

// Each long break goes on from where the previous one stopped.
export function pickExercises (round, water) {
  const picked = [0, 1, 2].map(index => moves[(round * 3 + index) % moves.length])
  return water ? ['water', ...picked] : picked
}

export function pickIdea (round, { water, breathing }) {
  const allowed = ideas.filter(({ id }) => (water || id !== 'water') && (breathing || id !== 'breathe'))
  return allowed[round % allowed.length]
}

export function breathAt (passed) {
  const position = passed % 10000
  const inhale = position < 4000
  return { inhale, length: inhale ? 4000 : 6000, count: Math.ceil(((inhale ? 4000 : 10000) - position) / 1000) }
}

export const fa = (value, digits = 1) => value.toLocaleString('fa-IR', { minimumIntegerDigits: digits, useGrouping: false })

export function clock (milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${fa(Math.floor(seconds / 60))}:${fa(seconds % 60, 2)}`
}
