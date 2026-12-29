package com.scims.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Optional outgoing e-mail. Never required: without SMTP settings nothing is sent. For local development set
 * MAIL_LOG_LINKS=true to have the message body written to the server log (never enable that in production, the log
 * would then contain reset links).
 */
@Service
@Slf4j
public class MailService {
    private final ObjectProvider<JavaMailSender> sender;
    @Value("${app.mail.from:no-reply@scims.local}") private String from;
    @Value("${app.mail.log-links:false}") private boolean logLinks;

    public MailService(ObjectProvider<JavaMailSender> sender) { this.sender = sender; }

    /** @return true when a real e-mail was handed to the SMTP server. */
    public boolean send(String to, String subject, String body) {
        JavaMailSender s = sender.getIfAvailable();
        if (s != null) {
            try {
                SimpleMailMessage m = new SimpleMailMessage();
                m.setFrom(from); m.setTo(to); m.setSubject(subject); m.setText(body);
                s.send(m);
                return true;
            } catch (Exception e) {
                log.error("E-mail to {} failed: {}", to, e.getClass().getSimpleName());
            }
        }
        if (logLinks) log.warn("[DEV MAIL not sent] to={} subject={}\n{}", to, subject, body);
        else log.info("E-mail not configured; message '{}' to {} was not sent", subject, to);
        return false;
    }
}
