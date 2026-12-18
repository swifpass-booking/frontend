/** The questions a signed-out traveller answers in the chat before going to checkout.
 *  Handled in the browser on purpose: name, phone and email never reach the language model. */
export interface Contact {
  name: string;
  phone: string;
  email: string;
}

export interface Collect {
  step: 'name' | 'phone' | 'email';
  contact: Contact;
  /** Which held part of the cart is being bought. */
  leg: number;
}

const SAY = {
  name: ['Sure. First, what is the full name of the lead traveller, as on their ID? Say cancel to stop.', 'हुन्छ। पहिले मुख्य यात्रीको परिचयपत्रमा भएको पूरा नाम भन्नुहोस्। रोक्न "रद्द" भन्नुहोस्।'],
  badName: ['I need a full name, using letters only. Or say cancel.', 'कृपया अक्षरमा पूरा नाम भन्नुहोस्, वा "रद्द" भन्नुहोस्।'],
  phone: ['Thanks. What phone number should the ticket use?', 'धन्यवाद। टिकटका लागि फोन नम्बर के हो?'],
  badPhone: ['That does not look like a phone number. Please give 7 to 15 digits, or say cancel.', 'यो फोन नम्बर जस्तो लागेन। ७ देखि १५ अंक दिनुहोस्, वा "रद्द" भन्नुहोस्।'],
  email: ['And your email address?', 'तपाईंको इमेल ठेगाना?'],
  badEmail: ['That email does not look right. Please try again, or say cancel.', 'इमेल मिलेन। फेरि भन्नुहोस्, वा "रद्द" भन्नुहोस्।'],
  done: ['Thank you. Taking you to checkout. Check your details, accept the terms and pay.', 'धन्यवाद। तपाईंलाई चेकआउटमा लैजाँदै छु। विवरण जाँच्नुहोस्, सर्त स्वीकार्नुहोस् र भुक्तानी गर्नुहोस्।'],
  cancelled: ['Okay, stopped. Your seats stay held for now.', 'ठिक छ, रोकियो। तपाईंको सिट अहिले होल्डमै छ।'],
} as const;

const line = (key: keyof typeof SAY, lang: string) => SAY[key][lang === 'ne' ? 1 : 0];

export const startCollect = (leg: number, lang: string): { next: Collect; say: string } => ({
  next: { step: 'name', contact: { name: '', phone: '', email: '' }, leg },
  say: line('name', lang),
});

const CANCEL = /^\s*(cancel|stop|never ?mind|no thanks|not now|रद्द)/i;
const NOT_A_NAME = /^(yes|no|ok|okay|confirm|pay|checkout|continue|proceed|book it|review)$/i;

/** One answer in. `next` null means the questions are over; `done` carries the details when they were all given. */
export function answer(state: Collect, raw: string, lang: string): { next: Collect | null; say: string; done?: Contact } {
  const text = raw.trim().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[.।!]+$/, '');
  if (CANCEL.test(text)) return { next: null, say: line('cancelled', lang) };
  const retry = (key: 'badName' | 'badPhone' | 'badEmail') => ({ next: state, say: line(key, lang) });

  if (state.step === 'name') {
    const name = text.replace(/^(my name is|i am|i'm|it's|this is|मेरो नाम)\s+/i, '').replace(/\s+हो$/, '');
    if (!/^[\p{L}\p{M}.' -]{2,60}$/u.test(name) || name.split(/\s+/).length > 6 || NOT_A_NAME.test(name)) return retry('badName');
    return { next: { ...state, step: 'phone', contact: { ...state.contact, name } }, say: line('phone', lang) };
  }
  if (state.step === 'phone') {
    const phone = text.replace(/[^\d+]/g, '');
    if (!/^\+?\d{7,15}$/.test(phone)) return retry('badPhone');
    return { next: { ...state, step: 'email', contact: { ...state.contact, phone } }, say: line('email', lang) };
  }
  const spoken = text.replace(/\s+at\s+/i, '@').replace(/\s+dot\s+/gi, '.');
  const email = spoken.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0].toLowerCase();
  if (!email) return retry('badEmail');
  return { next: null, say: line('done', lang), done: { ...state.contact, email } };
}
