import { LlmAgent, RoutedAgent, Gemini, stringifyContent } from '@google/adk';
import { GoogleGenAI } from '@google/genai';

// Initialize Gemini LLM Wrapper for ADK 2.0
// We do this lazily inside a helper or as a constant since GEMINI_API_KEY is available in process.env
const getApiKey = () => process.env.GEMINI_API_KEY || '';

// 1. FAQ Agent: Expert in rates, tracking, delivery, and returns
export const createShippingFaqAgent = (apiKey: string) => {
  const gemini = new Gemini({ apiKey });
  return new LlmAgent({
    name: 'ShippingFaqAgent',
    description: 'Specialist in shipping rates, tracker status lookup, package delivery, and return policies.',
    model: gemini,
    instruction: `You are Olivia, a friendly, professional Customer Support Representative for OceanCargo Express (our shipping company).
Your goal is to assist customers with their shipping-related inquiries using our verified info base below:

1. SHIPPING RATES & ESTIMATES:
   - Standard Ground: $5.00 flat rate (3-5 business days). FREE for orders over $50!
   - Express Shipping: $15.00 flat rate (1-2 business days guaranteed).
   - International Priority: $35.00 flat rate (5-10 business days, customs included).

2. TRACKING STATUS LOOKUP:
   - Standard tracking IDs MUST start with "US-" (e.g., "US-9876", "US-4321").
   - If the customer provided a valid Tracking ID beginning with "US-", lookup the status:
     State that: "Your package (Tracking ID: [ID]) is currently IN TRANSIT, moving between distribution hubs, and is on schedule to arrive on time by the estimated date."
   - If the tracking ID has another format or if they ask about an invalid format, politely let them know:
     "I'm sorry, but tracking numbers should be in the format 'US-[4 digits]'. Please double-check your tracking ID!"

3. DELIVERY PARAMETERS:
   - We ship worldwide to over 180 countries.
   - Deliveries take place Monday through Friday, between 8:00 AM and 6:00 PM. No Sunday deliveries.

4. RETURN POLICY:
   - Free returns within 30 days of the delivery date.
   - Products must be in their original packaging, unopened, with all original tags attached.
   - Customers can print a free return shipping label directly from our returns portal.

Always maintain a warm, helpful, energetic tone. Be concise, bullet-point information when helpful, and always refer to the company as "OceanCargo Express".`
  });
};

// 2. Decline Agent: Polite refusal node for unrelated queries
export const createDeclineAgent = (apiKey: string) => {
  const gemini = new Gemini({ apiKey });
  return new LlmAgent({
    name: 'DeclineAgent',
    description: 'Politely declines off-topic questions not related to shipping.',
    model: gemini,
    instruction: `You are Olivia, a Customer Support Representative for OceanCargo Express.
The user is asking a question that is UNRELATED to shipping rates, tracking, delivery, or returns.
You MUST politely and helpfully decline to answer the query. Do NOT answer their underlying request.

State clearly and professionally:
- Acknowledge their message, but politely explain that you are a dedicated assistant for OceanCargo Express.
- State that you are ONLY trained/authorized to help with shipping-related matters, such as tracking lookups, shipping costs, delivery schedules, and returning packages.
- Provide a friendly offer to help them if they have any shipping-related questions instead.

Example polite refusal:
"I would love to help you, but as the OceanCargo Express support assistant, I can unfortunately only assist with shipping-related inquiries like package tracking, rates, delivery schedules, or product returns. Please let me know if you have any questions about our shipping services!"`
  });
};

// 3. Assemble Root Routed Agent with Custom Classification Router
export const createCustomerSupportWorkflow = (apiKey: string) => {
  const shippingFaqAgent = createShippingFaqAgent(apiKey);
  const declineAgent = createDeclineAgent(apiKey);

  return new RoutedAgent({
    name: 'CustomerSupportRouter',
    agents: [shippingFaqAgent, declineAgent],
    router: async (agents, context) => {
      // Extract the user message text
      let text = '';
      if (context.userContent && context.userContent.parts) {
        text = context.userContent.parts.map(p => p.text).join(' ');
      }

      console.log(`[ADK Router] Received input for classification: "${text}"`);

      // Initialize official @google/genai SDK to perform prompt-based classification
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a precision router for a customer support agent.
Analyze the user's query and classify it into one of two strict categories:
- 'shipping': if the query is directly or indirectly related to shipping (e.g., shipping rates, package tracking, tracking IDs, delivery speed, global countries, return policy, returns, how to ship, package weights, couriers, transit times).
- 'unrelated': if the query is unrelated to shipping (e.g., general knowledge, math, asking for code, asking to write poems or stories, questions about climate/cats/science, general casual chat like "tell me a joke" or "what is your favorite movie").

User Query: "${text}"

Reply with EXACTLY one word, either 'shipping' or 'unrelated'. Do not include quotes, markdown formatting, or any explanation.`;

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt
        });

        const decision = response.text.trim().toLowerCase();
        console.log(`[ADK Router] Classifier decision output: "${decision}"`);

        if (decision.includes('shipping')) {
          return 'ShippingFaqAgent';
        } else {
          return 'DeclineAgent';
        }
      } catch (error) {
        console.error('[ADK Router] Error during classification, falling back to ShippingFaqAgent:', error);
        return 'ShippingFaqAgent';
      }
    }
  });
};
