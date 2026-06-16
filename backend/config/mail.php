<?php
function sendMail(string $to, string $subject, string $bodyHtml): bool {
    $from     = 'noreply@iug.cm';
    $fromName = 'IUG SIRQMS';
    $headers  = implode("\r\n", [
        "MIME-Version: 1.0",
        "Content-Type: text/html; charset=UTF-8",
        "From: $fromName <$from>",
        "Reply-To: $from",
        "X-Mailer: PHP/" . phpversion(),
    ]);
    return mail($to, $subject, $bodyHtml, $headers);
}

function mailTemplateTicketCreated(string $studentName, string $ticketNumber, string $title, string $dept): string {
    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;">
        <h2 style="margin:0;">IUG SIRQMS – Ticket Submitted</h2>
      </div>
      <div style="background:white;padding:20px;border-radius:0 0 6px 6px;">
        <p>Dear <strong>$studentName</strong>,</p>
        <p>Your request has been received. Here are your ticket details:</p>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">Ticket Number</td><td style="padding:8px;">$ticketNumber</td></tr>
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">Subject</td><td style="padding:8px;">$title</td></tr>
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">Department</td><td style="padding:8px;">$dept</td></tr>
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">Status</td><td style="padding:8px;color:orange;"><strong>Pending</strong></td></tr>
        </table>
        <p>You will be notified when your request is processed.</p>
        <p style="color:#666;font-size:12px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
    HTML;
}

function mailTemplateStatusUpdate(string $studentName, string $ticketNumber, string $newStatus, string $message): string {
    $colors = ['pending'=>'#f59e0b','in_progress'=>'#3b82f6','resolved'=>'#10b981','rejected'=>'#ef4444'];
    $color  = $colors[$newStatus] ?? '#666';
    $label  = ucfirst(str_replace('_',' ',$newStatus));
    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;">
        <h2 style="margin:0;">IUG SIRQMS – Ticket Update</h2>
      </div>
      <div style="background:white;padding:20px;border-radius:0 0 6px 6px;">
        <p>Dear <strong>$studentName</strong>,</p>
        <p>Your ticket <strong>$ticketNumber</strong> has been updated.</p>
        <p>New Status: <span style="color:$color;font-weight:bold;">$label</span></p>
        <p><strong>Message from staff:</strong><br>$message</p>
        <p style="color:#666;font-size:12px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
    HTML;
}
