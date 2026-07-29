import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { ticket_id, message, is_internal_note, new_status } = await req.json();
    if (!ticket_id || !message) throw new Error('ticket_id and message required');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: ticket } = await supabase.from('support_tickets').select('*').eq('id', ticket_id).single();
    if (!ticket) throw new Error('Ticket not found');

    // Insert reply
    await supabase.from('support_replies').insert({
      ticket_id,
      author_type: 'agent',
      author_name: 'Inspiration Technologies Support',
      author_email: Deno.env.get('SUPPORT_FROM_EMAIL') || 'support@inspirationplatforms.com',
      message,
      is_internal_note: is_internal_note || false,
    });

    // Update ticket
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (new_status) updates.status = new_status;
    if (!ticket.first_response_at && !is_internal_note) updates.first_response_at = new Date().toISOString();
    if (new_status === 'resolved') updates.resolved_at = new Date().toISOString();
    await supabase.from('support_tickets').update(updates).eq('id', ticket_id);

    // Email client (unless internal note)
    if (!is_internal_note) {
      const resendKey = Deno.env.get('RESEND_API_KEY');
      const fromEmail = Deno.env.get('SUPPORT_FROM_EMAIL') || 'support@inspirationplatforms.com';
      if (resendKey) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: `Inspiration Technologies Support <${fromEmail}>`,
            to: [ticket.client_email],
            subject: `Re: [${ticket.reference}] ${ticket.subject}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 560px; color: #1c1917;">
                <div style="background: #0A1B33; padding: 24px 32px;">
                  <div style="color: #FFFFFF; font-size: 18px; font-weight: bold;">Inspiration Technologies</div>
                  <div style="color: #8A9DC0; font-size: 13px; margin-top: 4px;">Technical Support · ${ticket.reference}</div>
                </div>
                <div style="padding: 32px;">
                  <p style="color: #57534e; font-size: 14px; margin: 0 0 20px;">Hi ${ticket.client_name}, we have an update on your support ticket.</p>
                  <div style="background: #F6F7F9; padding: 16px 20px; font-size: 13px; line-height: 1.7; white-space: pre-wrap; border-left: 3px solid #0A1B33;">${message}</div>
                  ${new_status === 'resolved' ? `
                  <div style="margin-top: 20px; background: #E6F4EC; border: 1px solid #276749; padding: 12px 16px; font-size: 13px; color: #276749;">
                    ✓ This ticket has been marked as resolved. If you need further assistance, please submit a new ticket.
                  </div>` : ''}
                  <p style="font-size: 12px; color: #8A9DC0; margin-top: 24px;">Reference: ${ticket.reference} · <a href="https://support.inspirationplatforms.com/ticket/${ticket.reference}" style="color: #0A1B33;">View ticket status</a></p>
                </div>
              </div>
            `,
          }),
        }).catch(e => console.error('Reply email failed:', e.message));
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
