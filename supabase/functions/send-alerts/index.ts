const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AlertData {
  pair: string;
  signal: string;
  price: number;
  confidence: number;
  rsi?: number;
  reasons?: string[];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const alertData: AlertData = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing Supabase environment variables');
    }

    const alertMessage = {
      pair: alertData.pair,
      type: alertData.signal,
      message: `Nova oportunidade de ${alertData.signal === 'BUY' ? 'COMPRA' : 'VENDA'} detectada em ${alertData.pair} a ${alertData.price.toFixed(4)}`,
      confidence: alertData.confidence,
      price: alertData.price,
      timestamp: new Date().toISOString(),
      rsi: alertData.rsi,
      reasons: alertData.reasons || [],
    };

    const response = await fetch(`${supabaseUrl}/rest/v1/trading_alerts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify({
        pair: alertData.pair,
        alert_type: alertData.signal,
        threshold: alertData.price,
        triggered_at: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to save alert: ${response.statusText}`);
    }

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Alert saved successfully',
      alert: alertMessage 
    }), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to send alert', message: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
