/**
 * Contract for the voice concierge bridge in models/agent-project/server.py
 * (a FastAPI wrapper around the LangGraph supervisor/worker team in
 * agents.py). That team can never charge the traveller — present_plan only
 * holds seats and prices a cart; turning it into a real booking still goes
 * through the normal manual Checkout page, same as every other booking.
 */
export interface VoiceTurnRequest {
  history?: PastMessage[];
  sessionId: string | null;
  message: string;
  token?: string | null;
  spendCeilingMinor?: number;
  lang?: string;
}

/** A reply still being written: the text so far, and the sentences in it that are already finished. */
/** One past message, so the agent can pick a conversation up after it lost its copy. */
export interface PastMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface VoicePartial {
  text: string;
  sentences: string[];
}

export interface VoiceTurnResponse {
  sessionId: string;
  /** Markdown, for the chat. */
  reply: string;
  /** The same reply as plain sentences, for the voice. */
  speech?: string | null;
  /** Set once the booking agent has held at least one item this conversation. */
  cartId: string | null;
  /** Set when this turn ran a search — fill the search form and open results. */
  search?: VoiceSearch | null;
  /** Set when the agent tracked a vehicle this turn — show it on a live map. */
  trackOccurrenceId?: string | null;
  /** Set when the guide listed places this turn — show them as cards. */
  places?: AgentPlace[] | null;
}

/** One restaurant or sight the guide agent listed. Prices and ratings exist only where a source gave them. */
export interface AgentPlace {
  name: string;
  nameNe?: string;
  kind?: 'restaurant' | 'sight';
  tags?: string[];
  openingHours?: string;
  description?: string;
  descriptionNe?: string;
  imageUrl?: string;
  imageCredit?: string;
  priceMinRupees?: number;
  priceMaxRupees?: number;
  priceText?: string;
  rating?: number;
  reviewCount?: number;
  ratingSource?: string;
  website?: string;
  latitude?: number;
  longitude?: number;
}

/** Search the agent just ran, in the same shape as the frontend's SearchCriteria. */
export interface VoiceSearch {
  mode: 'air' | 'bus' | 'rail' | 'event' | 'hotel' | 'resort' | 'hall' | null;
  from: string | null;
  to: string | null;
  date: string | null;
  passengers: number;
  /** Offers the agent saw, in the order it saw them; cards show only these. */
  offerIds?: string[];
}
