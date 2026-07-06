<?php
define('SMTP_HOST', 'smtp.gmail.com');
define('SMTP_PORT', 587);
define('SMTP_USER', 'ISHIDAPITCHOU1@GMAIL.COM');
define('SMTP_PASS', 'qcwh mgaz maqv zwqq');

function sendMail(string $to, string $subject, string $bodyHtml): bool {
    $crlf = "\r\n";
    $socket = @fsockopen(SMTP_HOST, SMTP_PORT, $errno, $errstr, 10);
    if (!$socket) {
        error_log("SMTP Connect Failed: $errstr");
        return false;
    }
    
    $getResponse = function($sock) {
        $data = "";
        while($str = fgets($sock, 515)) {
            $data .= $str;
            if(substr($str, 3, 1) == " ") { break; }
        }
        return $data;
    };
    
    $getResponse($socket); // banner
    fputs($socket, "EHLO localhost" . $crlf);
    $getResponse($socket);
    
    fputs($socket, "STARTTLS" . $crlf);
    $getResponse($socket);
    
    stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT);
    
    fputs($socket, "EHLO localhost" . $crlf);
    $getResponse($socket);
    
    fputs($socket, "AUTH LOGIN" . $crlf);
    $getResponse($socket);
    
    fputs($socket, base64_encode(SMTP_USER) . $crlf);
    $getResponse($socket);
    
    fputs($socket, base64_encode(SMTP_PASS) . $crlf);
    $res = $getResponse($socket);
    if (substr($res, 0, 3) !== '235') {
        error_log("SMTP Auth Failed: $res");
        return false;
    }
    
    fputs($socket, "MAIL FROM: <" . SMTP_USER . ">" . $crlf);
    $getResponse($socket);
    
    fputs($socket, "RCPT TO: <$to>" . $crlf);
    $getResponse($socket);
    
    fputs($socket, "DATA" . $crlf);
    $getResponse($socket);
    
    $headers = "From: IUG SIRQMS <" . SMTP_USER . ">" . $crlf .
               "To: <$to>" . $crlf .
               "Subject: =?UTF-8?B?" . base64_encode($subject) . "?=" . $crlf .
               "MIME-Version: 1.0" . $crlf .
               "Content-Type: text/html; charset=UTF-8" . $crlf .
               "Date: " . date("r") . $crlf . $crlf;
               
    fputs($socket, $headers . $bodyHtml . $crlf . "." . $crlf);
    $res = $getResponse($socket);
    $success = (substr($res, 0, 3) === '250');
    
    fputs($socket, "QUIT" . $crlf);
    fclose($socket);
    return $success;
}

function mailTemplateTicketCreated(string $studentName, string $ticketNumber, string $title, string $dept, string $lang = 'en'): string {
    $isFr = str_starts_with($lang, 'fr');
    $headerTitle = $isFr ? "IUG SIRQMS – Ticket Soumis" : "IUG SIRQMS – Ticket Submitted";
    $dear = $isFr ? "Cher/Chère" : "Dear";
    $intro = $isFr ? "Votre demande a été reçue. Voici les détails de votre ticket :" : "Your request has been received. Here are your ticket details:";
    
    $lblTicketNumber = $isFr ? "Numéro du Ticket" : "Ticket Number";
    $lblSubject = $isFr ? "Sujet" : "Subject";
    $lblDepartment = $isFr ? "Département" : "Department";
    $lblStatus = $isFr ? "Statut" : "Status";
    $valPending = $isFr ? "En attente" : "Pending";
    $outro = $isFr ? "Vous serez informé(e) lorsque votre demande sera traitée." : "You will be notified when your request is processed.";

    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;">
        <h2 style="margin:0;">$headerTitle</h2>
      </div>
      <div style="background:white;padding:20px;border-radius:0 0 6px 6px;">
        <p>$dear <strong>$studentName</strong>,</p>
        <p>$intro</p>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">$lblTicketNumber</td><td style="padding:8px;">$ticketNumber</td></tr>
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">$lblSubject</td><td style="padding:8px;">$title</td></tr>
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">$lblDepartment</td><td style="padding:8px;">$dept</td></tr>
          <tr><td style="padding:8px;background:#f0f4ff;font-weight:bold;">$lblStatus</td><td style="padding:8px;color:orange;"><strong>$valPending</strong></td></tr>
        </table>
        <p>$outro</p>
        <p style="color:#666;font-size:12px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
    HTML;
}

function mailTemplateStatusUpdate(string $studentName, string $ticketNumber, string $newStatus, string $message, string $lang = 'en'): string {
    $isFr = str_starts_with($lang, 'fr');
    $colors = ['pending'=>'#f59e0b','in_progress'=>'#3b82f6','resolved'=>'#10b981','rejected'=>'#ef4444'];
    $color  = $colors[$newStatus] ?? '#666';
    
    if ($isFr) {
        $statusMap = ['pending'=>'En attente', 'in_progress'=>'En cours', 'resolved'=>'Résolu', 'rejected'=>'Rejeté'];
    } else {
        $statusMap = ['pending'=>'Pending', 'in_progress'=>'In Progress', 'resolved'=>'Resolved', 'rejected'=>'Rejected'];
    }
    $label = $statusMap[$newStatus] ?? ucfirst(str_replace('_',' ',$newStatus));

    $headerTitle = $isFr ? "IUG SIRQMS – Mise à jour du Ticket" : "IUG SIRQMS – Ticket Update";
    $dear = $isFr ? "Cher/Chère" : "Dear";
    $intro = $isFr ? "Votre ticket <strong>$ticketNumber</strong> a été mis à jour." : "Your ticket <strong>$ticketNumber</strong> has been updated.";
    $lblNewStatus = $isFr ? "Nouveau Statut :" : "New Status:";
    $lblMessage = $isFr ? "Message du personnel :" : "Message from staff:";

    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;">
        <h2 style="margin:0;">$headerTitle</h2>
      </div>
      <div style="background:white;padding:20px;border-radius:0 0 6px 6px;">
        <p>$dear <strong>$studentName</strong>,</p>
        <p>$intro</p>
        <p>$lblNewStatus <span style="color:$color;font-weight:bold;">$label</span></p>
        <p><strong>$lblMessage</strong><br>$message</p>
        <p style="color:#666;font-size:12px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
    HTML;
}

function mailTemplateOtp(string $name, string $code, string $lang = 'en'): string {
    $isFr = str_starts_with($lang, 'fr');
    
    $headerTitle = $isFr ? "IUG SIRQMS – Code de Vérification" : "IUG SIRQMS – Verification Code";
    $dear = $isFr ? "Bonjour" : "Hello";
    $intro = $isFr ? "Voici votre code à usage unique (OTP) pour activer votre compte. Ce code expire dans 15 minutes." : "Here is your One-Time Password (OTP) to activate your account. This code expires in 15 minutes.";
    $outro = $isFr ? "Si vous n'avez pas demandé ce code, veuillez ignorer cet e-mail." : "If you did not request this code, please ignore this email.";

    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;text-align:center;">
        <h2 style="margin:0;">$headerTitle</h2>
      </div>
      <div style="background:white;padding:30px 20px;border-radius:0 0 6px 6px;text-align:center;">
        <p style="font-size:16px;color:#333;">$dear <strong>$name</strong>,</p>
        <p style="font-size:14px;color:#666;">$intro</p>
        
        <div style="margin:30px 0;padding:20px;background:#f0f4ff;border-radius:8px;display:inline-block;">
          <h1 style="margin:0;font-size:36px;letter-spacing:6px;color:#1a237e;">$code</h1>
        </div>
        
        <p style="font-size:12px;color:#999;margin-top:30px;">$outro</p>
        <p style="color:#aaa;font-size:11px;margin-top:20px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
function mailTemplateForgotPassword(string $name, string $code, string $lang = 'en'): string {
    $isFr = str_starts_with($lang, 'fr');
    
    $headerTitle = $isFr ? "IUG SIRQMS – Récupération de Mot de Passe" : "IUG SIRQMS – Password Recovery";
    $dear = $isFr ? "Bonjour" : "Hello";
    $intro = $isFr ? "Nous avons reçu une demande de réinitialisation de mot de passe pour votre compte. Voici votre code OTP pour réinitialiser votre mot de passe (valide pendant 15 minutes) :" : "We received a request to reset your password. Use the following OTP code to proceed (valid for 15 minutes):";
    $outro = $isFr ? "Si vous n'avez pas demandé cette réinitialisation, vous pouvez ignorer cet e-mail en toute sécurité." : "If you did not request a password reset, please ignore this email.";

    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;text-align:center;">
        <h2 style="margin:0;">$headerTitle</h2>
      </div>
      <div style="background:white;padding:30px 20px;border-radius:0 0 6px 6px;text-align:center;">
        <p style="font-size:16px;color:#333;">$dear <strong>$name</strong>,</p>
        <p style="font-size:14px;color:#666;">$intro</p>
        
        <div style="margin:30px 0;padding:20px;background:#f0f4ff;border-radius:8px;display:inline-block;">
          <h1 style="margin:0;font-size:36px;letter-spacing:6px;color:#1a237e;">$code</h1>
        </div>
        
        <p style="font-size:12px;color:#999;margin-top:30px;">$outro</p>
        <p style="color:#aaa;font-size:11px;margin-top:20px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
HTML;
}

function mailTemplateForgotPassword(string $name, string $code, string $lang = 'en'): string {
    $isFr = str_starts_with($lang, 'fr');
    
    $headerTitle = $isFr ? "IUG SIRQMS – Récupération de Mot de Passe" : "IUG SIRQMS – Password Recovery";
    $dear = $isFr ? "Bonjour" : "Hello";
    $intro = $isFr ? "Nous avons reçu une demande de réinitialisation de mot de passe pour votre compte. Voici votre code OTP pour réinitialiser votre mot de passe (valide pendant 15 minutes) :" : "We received a request to reset your password. Use the following OTP code to proceed (valid for 15 minutes):";
    $outro = $isFr ? "Si vous n'avez pas demandé cette réinitialisation, vous pouvez ignorer cet e-mail en toute sécurité." : "If you did not request a password reset, please ignore this email.";

    return <<<HTML
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f9f9f9;padding:20px;border-radius:8px;">
      <div style="background:#1a237e;color:white;padding:16px;border-radius:6px 6px 0 0;text-align:center;">
        <h2 style="margin:0;">$headerTitle</h2>
      </div>
      <div style="background:white;padding:30px 20px;border-radius:0 0 6px 6px;text-align:center;">
        <p style="font-size:16px;color:#333;">$dear <strong>$name</strong>,</p>
        <p style="font-size:14px;color:#666;">$intro</p>
        
        <div style="margin:30px 0;padding:20px;background:#f0f4ff;border-radius:8px;display:inline-block;">
          <h1 style="margin:0;font-size:36px;letter-spacing:6px;color:#1a237e;">$code</h1>
        </div>
        
        <p style="font-size:12px;color:#999;margin-top:30px;">$outro</p>
        <p style="color:#aaa;font-size:11px;margin-top:20px;">Institut Universitaire du Golfe de Guinée – Douala, Cameroon</p>
      </div>
    </div>
HTML;
}

