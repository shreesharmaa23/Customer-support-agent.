import React, { useState, useRef, useEffect } from 'react';
import { 
  Ship, 
  Package, 
  Send, 
  HelpCircle, 
  Ban, 
  CheckCircle, 
  ArrowRight, 
  RefreshCw, 
  Terminal, 
  MessageSquare, 
  Activity, 
  TrendingUp, 
  Trash2,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  routedAgent?: string;
}

interface ADKEvent {
  author?: string;
  text: string;
  timestamp: number;
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "Hello! Welcome to OceanCargo Express Support. I am Olivia, your ADK-powered support representative. Feel free to ask me anything about our shipping rates, delivery times, tracking package status, or returns policy!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      routedAgent: 'System'
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [sessionId, setSessionId] = useState<string>(`session-${Math.floor(Math.random() * 10000)}`);
  const [isSending, setIsSending] = useState(false);
  
  // Graph visualizer state
  const [activeNode, setActiveNode] = useState<'idle' | 'input' | 'classifier' | 'shipping-agent' | 'decline-agent' | 'done'>('idle');
  const [lastClassification, setLastClassification] = useState<'none' | 'shipping' | 'unrelated'>('none');
  const [rawEventLogs, setRawEventLogs] = useState<ADKEvent[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const sampleQueries = {
    shipping: [
      { text: "How much does standard ground shipping cost?", explanation: "Should route to ShippingFaqAgent (Rates)" },
      { text: "Where is my package with ID US-9912?", explanation: "Should route to ShippingFaqAgent (Tracking)" },
      { text: "What is your 30-day return policy?", explanation: "Should route to ShippingFaqAgent (Returns)" },
      { text: "Do you ship international priority?", explanation: "Should route to ShippingFaqAgent (Delivery)" }
    ],
    unrelated: [
      { text: "Can you write a short poem about the ocean?", explanation: "Should route to DeclineAgent (Off-topic)" },
      { text: "What runs but never walks, and has a bed but never sleeps?", explanation: "Should route to DeclineAgent (Riddle)" },
      { text: "What's the weather like in New York today?", explanation: "Should route to DeclineAgent (Off-topic)" },
      { text: "Recommend some fast action movies.", explanation: "Should route to DeclineAgent (Off-topic)" }
    ]
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const resetSession = () => {
    setSessionId(`session-${Math.floor(Math.random() * 10000)}`);
    setMessages([
      {
        id: 'welcome',
        sender: 'assistant',
        text: "Session reset! Hello! I am Olivia, your dedicated OceanCargo support assistant. How can I assist you with shipping rates, tracking, delivery packages, or returns today?",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        routedAgent: 'System'
      }
    ]);
    setRawEventLogs([]);
    setActiveNode('idle');
    setLastClassification('none');
    setErrorMessage(null);
  };

  const handleSend = async (messageText: string) => {
    if (!messageText.trim() || isSending) return;

    setErrorMessage(null);
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-user`,
      sender: 'user',
      text: messageText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsSending(true);

    // ADK Visualizer Step 1: User sends message
    setActiveNode('input');

    // ADK Visualizer Step 2: Transitioning to the classifier routing node
    const delay = (ms: number) => new Promise(res => setTimeout(res, ms));
    await delay(600);
    setActiveNode('classifier');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: messageText,
          sessionId
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Server returned an error');
      }

      const routedAgent = data.routedAgent; // 'ShippingFaqAgent' or 'DeclineAgent'
      setRawEventLogs(data.events || []);

      // ADK Visualizer Step 3: Transition to the specific agent node
      if (routedAgent === 'ShippingFaqAgent') {
        setActiveNode('shipping-agent');
        setLastClassification('shipping');
      } else {
        setActiveNode('decline-agent');
        setLastClassification('unrelated');
      }

      await delay(900);

      // ADK Visualizer Step 4: Final output delivered
      const replyMsg: ChatMessage = {
        id: `msg-${Date.now()}-reply`,
        sender: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        routedAgent: routedAgent
      };

      setMessages(prev => [...prev, replyMsg]);
      setActiveNode('done');

    } catch (error: any) {
      console.error('Error during chat request:', error);
      setErrorMessage(error.message || 'Failed to exchange message with the agent server.');
      setActiveNode('idle');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" id="app_root">
      {/* HEADER BAR */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between" id="app_header">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg ring-1 ring-indigo-400/20 flex items-center justify-center">
            <Ship className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-semibold tracking-tight text-white leading-none">OceanCargo Express</h1>
              <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider font-mono bg-indigo-505/10 bg-indigo-900/40 text-indigo-300 rounded-full border border-indigo-700/50">ADK 2.0 Graph Workflow</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">Automated Multi-Agent Routing Solution</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="hidden md:flex flex-col items-end text-xs font-mono text-slate-400">
            <span className="text-[10px] text-slate-500 uppercase">Current Session ID</span>
            <span className="text-slate-300 font-medium">{sessionId}</span>
          </div>
          <button 
            id="reset_session_btn"
            onClick={resetSession}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-300 text-xs font-medium transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reset Flow</span>
          </button>
        </div>
      </header>

      {/* BODY GRID */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden" id="main_content_area">
        
        {/* LEFT COLUMN: VISUALIZERS & FAQ INFORMATION (Lg: 5/12) */}
        <section className="lg:col-span-5 flex flex-col space-y-6 overflow-y-auto" id="config_visual_column">
          
          {/* ADK 2.0 WORKFLOW GRAPH VISUALIZER */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden" id="workflow_visualizer_card">
            <div className="bg-gradient-to-r from-indigo-500/10 via-transparent to-transparent absolute inset-0 pointer-events-none" />
            <div className="flex items-center space-x-2 mb-4">
              <Activity className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold tracking-wide text-slate-200">ADK 2.0 Graph Routing Map</h2>
            </div>

            {/* FLOW GRAPH DIAGRAM */}
            <div className="relative py-4 flex flex-col space-y-4" id="graph_nodes_container">
              
              {/* Node 1: Input Query */}
              <div className="flex items-center justify-between">
                <div 
                  id="node_user_input"
                  className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl border transition-all duration-300 w-full sm:w-auto ${
                    activeNode === 'input' 
                      ? 'bg-indigo-950/80 border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.25)] text-white scale-102 font-medium' 
                      : 'bg-slate-800/50 border-slate-700 text-slate-300'
                  }`}
                >
                  <MessageSquare className={`h-4 w-4 ${activeNode === 'input' ? 'text-indigo-400 animate-pulse' : 'text-slate-400'}`} />
                  <div>
                    <h3 className="text-xs font-semibold leading-tight">1. Customer Prompt</h3>
                    <p className="text-[10px] text-slate-400 font-mono">User Input Node</p>
                  </div>
                </div>
                {/* Connection line */}
                <span className="hidden sm:inline-block h-0.5 w-10 bg-slate-700" />
              </div>

              {/* Arrow separator downward or connector */}
              <div className="pl-6 h-4 border-l-2 border-dashed border-slate-700 ml-5" />

              {/* Node 2: Classifier Node */}
              <div className="flex items-center space-x-4">
                <div 
                  id="node_router"
                  className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl border transition-all duration-300 w-full sm:w-auto ${
                    activeNode === 'classifier' 
                      ? 'bg-purple-950/80 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.25)] text-white scale-102 font-medium' 
                      : 'bg-slate-800/50 border-slate-700 text-slate-300'
                  }`}
                >
                  <RefreshCw className={`h-4 w-4 ${activeNode === 'classifier' ? 'text-purple-400 animate-spin' : 'text-slate-400'}`} />
                  <div>
                    <h3 className="text-xs font-semibold leading-tight">2. RoutedAgent Classifier</h3>
                    <p className="text-[10px] text-slate-400 font-mono">Gemini 2.5 router function</p>
                  </div>
                </div>

                <AnimatePresence>
                  {lastClassification !== 'none' && (
                    <motion.span 
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border capitalize ${
                        lastClassification === 'shipping' 
                          ? 'bg-indigo-950 border-indigo-700 text-indigo-400' 
                          : 'bg-amber-950 border-amber-800 text-amber-400'
                      }`}
                    >
                      Class: {lastClassification}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div className="pl-6 h-4 border-l-2 border-dashed border-slate-700 ml-5 relative">
                <div className="absolute top-1/2 left-0 h-0.5 w-12 border-t border-dashed border-slate-700" />
              </div>

              {/* NODE 3: SPLIT AGENTS PATHWAY */}
              <div className="grid grid-cols-2 gap-4" id="split_agents_row">
                
                {/* Shipping FAQ Specialist Option */}
                <div 
                  id="node_agent_shipping"
                  className={`flex flex-col p-3 rounded-xl border transition-all duration-300 ${
                    activeNode === 'shipping-agent' 
                      ? 'bg-emerald-950/40 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.25)] text-white scale-102 font-medium' 
                      : 'bg-slate-800/30 border-slate-700 text-slate-400'
                  } ${lastClassification === 'unrelated' ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-center space-x-2">
                    <CheckCircle className={`h-3.5 w-3.5 ${activeNode === 'shipping-agent' ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span className="text-xs font-semibold">ShippingFaqAgent</span>
                  </div>
                  <p className="text-[9px] text-slate-400 font-mono mt-1">Rates, tracking & rules</p>
                </div>

                {/* Decline Agent Option */}
                <div 
                  id="node_agent_decline"
                  className={`flex flex-col p-3 rounded-xl border transition-all duration-300 ${
                    activeNode === 'decline-agent' 
                      ? 'bg-amber-950/40 border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.25)] text-white scale-102 font-medium' 
                      : 'bg-slate-800/30 border-slate-700 text-slate-400'
                  } ${lastClassification === 'shipping' ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-center space-x-2">
                    <Ban className={`h-3.5 w-3.5 ${activeNode === 'decline-agent' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span className="text-xs font-semibold">DeclineAgent</span>
                  </div>
                  <p className="text-[9px] text-slate-400 font-mono mt-1">Polite refusal responder</p>
                </div>

              </div>

              <div className="flex justify-between relative">
                <div className="w-1/2 flex justify-center border-r-2 border-dashed border-slate-700 h-6 -mt-1" />
                <div className="w-1/2" />
              </div>

              {/* Node 4: Final Output Response */}
              <div className="flex justify-center" id="final_output_node_row">
                <div 
                  id="node_final_output"
                  className={`flex items-center space-x-2.5 px-3 py-2 rounded-xl border transition-all duration-300 ${
                    activeNode === 'done' 
                      ? 'bg-blue-950/80 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)] text-white' 
                      : 'bg-slate-800/40 border-slate-700 text-slate-400'
                  }`}
                >
                  <TrendingUp className={`h-4 w-4 ${activeNode === 'done' ? 'text-blue-400' : 'text-slate-500'}`} />
                  <span className="text-xs font-semibold">4. Result Delivered</span>
                </div>
              </div>

            </div>
          </div>

          {/* TEMPLATE QUICK CHATS */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex-1 flex flex-col" id="quick_chats_card">
            <h2 className="text-sm font-semibold tracking-wide text-slate-200 mb-3 flex items-center space-x-2">
              <HelpCircle className="h-4 w-4 text-slate-400" />
              <span>Interactive Evaluation Prompts</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4 bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 leading-relaxed">
              Tap any test query below. The multi-agent workflow will invoke, run the model classifier in real time, and route it to the correct specialized node!
            </p>

            <div className="space-y-4 flex-1 overflow-y-auto pr-1" id="templates_scrollable">
              {/* Category 1: Related (Routes to FAQ) */}
              <div>
                <p className="text-[10px] uppercase font-mono font-bold text-indigo-400 tracking-wider mb-2 flex items-center space-x-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
                  <span>Related Shipping Queries</span>
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {sampleQueries.shipping.map((sq, idx) => (
                    <button 
                      key={`ship-${idx}`}
                      onClick={() => {
                        setInputValue(sq.text);
                        handleSend(sq.text);
                      }}
                      disabled={isSending}
                      className="text-left py-2 px-3 bg-slate-850 bg-slate-800/40 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800 rounded-xl transition-all cursor-pointer group disabled:opacity-50"
                    >
                      <div className="flex items-start justify-between">
                        <span className="text-xs text-slate-200 group-hover:text-indigo-300 font-medium leading-normal pr-2">{sq.text}</span>
                        <ArrowRight className="h-3 w-3 text-slate-500 group-hover:text-indigo-400 shrink-0 mt-0.5" />
                      </div>
                      <p className="text-[9px] text-indigo-400/80 font-mono mt-1">{sq.explanation}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category 2: Unrelated (Routes to Refusal) */}
              <div>
                <p className="text-[10px] uppercase font-mono font-bold text-amber-500 tracking-wider mb-2 flex items-center space-x-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                  <span>Unrelated / Off-Topic Queries</span>
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {sampleQueries.unrelated.map((sq, idx) => (
                    <button 
                      key={`unrel-${idx}`}
                      onClick={() => {
                        setInputValue(sq.text);
                        handleSend(sq.text);
                      }}
                      disabled={isSending}
                      className="text-left py-2 px-3 bg-slate-855 bg-slate-800/40 border border-slate-800 hover:border-amber-500/50 hover:bg-slate-800 rounded-xl transition-all cursor-pointer group disabled:opacity-50"
                    >
                      <div className="flex items-start justify-between">
                        <span className="text-xs text-slate-200 group-hover:text-amber-300 font-medium leading-normal pr-2">{sq.text}</span>
                        <ArrowRight className="h-3 w-3 text-slate-500 group-hover:text-amber-400 shrink-0 mt-0.5" />
                      </div>
                      <p className="text-[9px] text-amber-500/80 font-mono mt-1">{sq.explanation}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

        </section>

        {/* RIGHT COLUMN: CHAT INTERFACE & EVENT INSPECTOR (Lg: 7/12) */}
        <section className="lg:col-span-7 flex flex-col space-y-6 overflow-hidden" id="chat_and_logs_column">
          
          {/* SECURE CHAT INTERFACE */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl flex flex-col h-[520px] relative overflow-hidden" id="chat_room">
            
            {/* CHAT HEADER */}
            <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm flex items-center justify-between" id="chat_header">
              <div className="flex items-center space-x-3">
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping absolute" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 relative" />
                <div>
                  <h3 className="text-slate-200 text-xs font-semibold leading-tight flex items-center space-x-1">
                    <span>Olivia</span>
                    <span className="text-[10px] text-indigo-400 font-mono italic">Support Agent</span>
                  </h3>
                  <p className="text-[9px] text-slate-400">Underlying Framework: Google ADK 2.0</p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5 text-[10px] text-slate-400 font-mono">
                <Lock className="h-3 w-3 text-slate-500" />
                <span>Secure Server Port Connection</span>
              </div>
            </div>

            {/* MESSAGE LIST */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4" id="message_history">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div 
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center space-x-1 mb-1">
                      <span className="text-[10px] font-semibold text-slate-400 capitalize">
                        {msg.sender === 'user' ? 'Customer' : 'Olivia (Support Agent)'}
                      </span>
                      {msg.routedAgent && (
                        <span className={`text-[8px] font-mono px-1 py-0.2 rounded border ${
                          msg.routedAgent === 'ShippingFaqAgent' 
                            ? 'bg-indigo-950 border-indigo-700/50 text-indigo-400' 
                            : msg.routedAgent === 'DeclineAgent'
                            ? 'bg-amber-955 bg-amber-950 border-amber-800/50 text-amber-400'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}>
                          Agent: {msg.routedAgent}
                        </span>
                      )}
                    </div>

                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-md ${
                      msg.sender === 'user' 
                        ? 'bg-indigo-600 text-white rounded-tr-none border border-indigo-500/20' 
                        : 'bg-slate-800 text-slate-100 rounded-tl-none border border-slate-700/60'
                    }`}>
                      <p className="whitespace-pre-line">{msg.text}</p>
                    </div>

                    <span className="text-[9px] text-slate-500 mt-1 uppercase font-mono">{msg.timestamp}</span>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Loader */}
              {isSending && (
                <div className="flex flex-col items-start" id="chat_sending_indicator">
                  <div className="flex items-center space-x-1 mb-1">
                    <span className="text-[10px] font-semibold text-slate-400">Workflow is evaluating...</span>
                  </div>
                  <div className="bg-slate-800 rounded-2xl rounded-tl-none px-4 py-3 border border-slate-700/60 flex items-center space-x-2">
                    <div className="flex space-x-1">
                      <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">Routing graph path...</span>
                  </div>
                </div>
              )}

              {/* Error Alert */}
              {errorMessage && (
                <div className="bg-rose-955 bg-rose-900/20 text-rose-300 border border-rose-700/50 text-xs p-3.5 rounded-xl flex items-start space-x-2.5" id="chat_error_card">
                  <Trash2 className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-rose-200">Execution Blocked</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed">{errorMessage}</p>
                    <p className="text-[10px] text-slate-400 mt-2">Did you configure your <code className="font-mono bg-slate-900 border border-slate-800 px-1 py-0.5 rounded text-indigo-300">GEMINI_API_KEY</code> inside the secrets tab?</p>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* CHAT INPUT AREA */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSend(inputValue);
              }}
              className="p-4 border-t border-slate-800 bg-slate-900/90 backdrop-blur-sm flex items-center space-x-2"
              id="chat_input_form"
            >
              <input 
                id="chat_user_input_field"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={isSending}
                placeholder={isSending ? "Graph execution running..." : "Ask standard ground shipping costs or track order US-4321..."}
                className="flex-1 bg-slate-950 hover:bg-slate-900/65 focus:bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/35 transition disabled:opacity-50"
              />
              <button 
                id="chat_send_button"
                className="p-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-md flex items-center justify-center transition disabled:opacity-50 disabled:bg-slate-800 disabled:text-slate-500 shrink-0 cursor-pointer"
                disabled={isSending || !inputValue.trim()}
                type="submit"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* ADK 2.0 EVENTS STREAM INSPECTOR */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col flex-1" id="event_logs_card">
            <div className="flex items-center justify-between mb-3.5" id="inspector_header">
              <div className="flex items-center space-x-2">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <h3 className="text-slate-200 text-xs font-semibold tracking-wide">ADK 2.0 Live Event Stream</h3>
              </div>
              <span className="text-[9px] text-slate-400 bg-slate-950 px-2 py-0.5 border border-slate-800 rounded font-mono uppercase">Developer Console</span>
            </div>

            <div className="bg-slate-950 border border-slate-850 rounded-xl p-3.5 font-mono text-[10px] leading-relaxed text-slate-350 overflow-y-auto flex-1 max-h-[220px] space-y-2 h-[180px]" id="logs_terminal_body">
              {rawEventLogs.length === 0 ? (
                <div className="text-slate-500 italic h-full flex items-center justify-center text-center">
                  <span>Console Idle. Submit a chat prompt or tap an evaluation prompt above to capture the complete agent event cascade.</span>
                </div>
              ) : (
                rawEventLogs.map((log, i) => {
                  let badgeColor = "bg-slate-800 text-slate-300";
                  if (log.author === "user") badgeColor = "bg-sky-950 text-sky-400 border border-sky-800/40";
                  if (log.author === "ShippingFaqAgent") badgeColor = "bg-indigo-950 text-indigo-400 border border-indigo-700/50";
                  if (log.author === "DeclineAgent") badgeColor = "bg-amber-955 bg-amber-900/30 text-amber-400 border border-amber-800/40";
                  
                  return (
                    <div key={`log-${i}`} className="border-b border-slate-900 pb-2 last:border-0">
                      <div className="flex items-center space-x-2 text-slate-400 mb-1">
                        <span className="text-emerald-500">➔</span>
                        <span className="text-[9px] text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                        <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded font-mono ${badgeColor}`}>
                          {log.author || 'SystemRouter'}
                        </span>
                      </div>
                      <p className="text-slate-300 pl-4">{log.text}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </section>

      </main>

      {/* FOOTER credit */}
      <footer className="border-t border-slate-900 bg-slate-950 px-6 py-4 text-center text-xs text-slate-500" id="app_footer">
        <p>Built with Google Agent Development Kit (ADK) 2.0 & Gemini 2.5 • Absolute compliance with client port requirements</p>
      </footer>
    </div>
  );
}
