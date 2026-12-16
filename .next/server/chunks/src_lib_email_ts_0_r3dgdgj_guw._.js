module.exports=[92749,a=>{"use strict";var b=a.i(73296),c=a.i(22734),d=a.i(14747);a.s(["sendEmployeeCredentials",0,async function({to:a,name:e,employeeId:f,password:g,role:h}){try{let i=process.env.SMTP_HOST||"smtp.gmail.com",j=Number(process.env.SMTP_PORT||"465"),k=process.env.SMTP_USER||"",l=process.env.SMTP_PASS||"",m=process.env.SMTP_FROM_NAME||"Godwin Hotels ERP Admin",n=d.default.join(process.cwd(),"data"),o=d.default.join(n,"audit_credentials.json");try{c.default.existsSync(n)||c.default.mkdirSync(n,{recursive:!0});let b=c.default.existsSync(o)?JSON.parse(c.default.readFileSync(o,"utf-8")):[];b.push({timestamp:new Date().toISOString(),to:a,employeeId:f,name:e,role:h,sent:!!(k&&l)}),c.default.writeFileSync(o,JSON.stringify(b.slice(-200),null,2))}catch{}if(!k||!l)return console.log(`[SMTP SIMULATION] Onboarding credentials for ${e} (${f}):`),console.log(`Email: ${a} | Password: ${g} | Portal: https://grandgodwin.com/login`),{success:!0,message:"Credentials generated and logged. (SMTP credentials not configured in .env; email simulated)"};let p=b.f.createTransport({host:i,port:j,secure:465===j,auth:{user:k,pass:l}}),q=process.env.NEXT_PUBLIC_APP_URL||"https://grandgodwin.com/login",r=`
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 24px; text-align: center; color: white;">
          <h1 style="margin: 0 0 6px 0; font-size: 22px; font-weight: 800; letter-spacing: -0.02em; color: #f59e0b;">
            HOTEL GRAND GODWIN &amp; GODWIN DELUXE
          </h1>
          <p style="margin: 0; font-size: 13px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">
            Official ERP &amp; Staff Terminal Onboarding
          </p>
        </div>

        <div style="padding: 28px 24px;">
          <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #0f172a;">
            Welcome to the Team, ${e}!
          </h2>
          <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
            Your employee profile and official portal credentials have been provisioned in the Godwin Enterprise ERP System. You can now access your attendance logs, duty roster, and submit leave requests directly from any device.
          </p>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin-bottom: 24px;">
            <div style="margin-bottom: 10px; font-size: 13px;">
              <span style="color: #64748b; font-weight: 600;">Staff ID:</span>
              <strong style="color: #0f172a; margin-left: 8px; font-family: monospace; font-size: 14px;">${f}</strong>
            </div>
            <div style="margin-bottom: 10px; font-size: 13px;">
              <span style="color: #64748b; font-weight: 600;">Login Portal:</span>
              <a href="${q}" style="color: #2563eb; margin-left: 8px; text-decoration: none; font-weight: 600;">${q}</a>
            </div>
            <div style="margin-bottom: 10px; font-size: 13px;">
              <span style="color: #64748b; font-weight: 600;">Username / Email:</span>
              <strong style="color: #0f172a; margin-left: 8px;">${a}</strong>
            </div>
            <div style="font-size: 13px;">
              <span style="color: #64748b; font-weight: 600;">Assigned Role:</span>
              <span style="background: #dbeafe; color: #1e40af; padding: 2px 8px; border-radius: 999px; margin-left: 8px; font-size: 12px; font-weight: 700;">${h}</span>
            </div>
            <div style="margin-top: 12px; padding-top: 12px; border-top: 1px dashed #cbd5e1; font-size: 13px;">
              <span style="color: #64748b; font-weight: 600;">Temporary Password:</span>
              <span style="background: #fef3c7; color: #92400e; padding: 4px 10px; border-radius: 6px; font-family: monospace; font-size: 15px; font-weight: 800; margin-left: 8px; letter-spacing: 0.05em;">${g}</span>
            </div>
          </div>

          <div style="text-align: center; margin-bottom: 24px;">
            <a href="${q}" style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 700; font-size: 14px; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);">
              Access Godwin ERP Portal ➔
            </a>
          </div>

          <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #94a3b8; text-align: center;">
            🔒 Security Notice: Please do not share these credentials with anyone. For assistance, contact Hotel Management at mail@godwinhotels.com.
          </p>
        </div>

        <div style="background: #f1f5f9; padding: 14px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
          Hotel Grand Godwin &amp; Hotel Godwin Deluxe • Arakashan Road, Pahar Ganj, New Delhi - 110055
        </div>
      </div>
    `;return await p.sendMail({from:`"${m}" <${k}>`,to:a,subject:`Welcome to Godwin Hotels - Your ERP Credentials (${f})`,html:r}),{success:!0,message:`Credentials successfully dispatched to ${a}`}}catch(a){return console.error("Failed to send credentials email:",a),{success:!1,message:"Failed to send credentials email",error:a.message}}},"sendLeaveApprovalEmail",0,async function({to:a,name:c,employeeId:d,fromDate:e,toDate:f,leaveType:g="Approved Leave",approverNote:h="Approved by Management"}){try{let i=process.env.SMTP_HOST||"smtp.gmail.com",j=Number(process.env.SMTP_PORT||"465"),k=process.env.SMTP_USER||"",l=process.env.SMTP_PASS||"",m=process.env.SMTP_FROM_NAME||"Godwin Hotels HR Administration";if(!k||!l)return console.log(`[SMTP SIMULATION] Leave Approval Notification for ${c} (${d}):`),console.log(`To: ${a} | Dates: ${e} to ${f} | Type: ${g}`),{success:!0,message:"Leave approval email simulated (SMTP credentials not configured in .env)"};let n=b.f.createTransport({host:i,port:j,secure:465===j,auth:{user:k,pass:l}}),o=`
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); padding: 24px; text-align: center; color: white;">
          <h1 style="margin: 0 0 6px 0; font-size: 22px; font-weight: 800; letter-spacing: -0.02em; color: #fde68a;">
            HOTEL GRAND GODWIN &amp; GODWIN DELUXE
          </h1>
          <p style="margin: 0; font-size: 13px; color: #a7f3d0; text-transform: uppercase; letter-spacing: 0.05em;">
            HR Leave Approval Notice
          </p>
        </div>

        <div style="padding: 28px 24px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="display: inline-block; width: 56px; height: 56px; line-height: 56px; border-radius: 50%; background: #d1fae5; color: #059669; font-size: 28px;">
              ✓
            </div>
            <h2 style="margin: 12px 0 4px 0; font-size: 20px; font-weight: 800; color: #0f172a;">
              Leave Request Approved
            </h2>
            <p style="margin: 0; font-size: 14px; color: #64748b;">
              Dear <strong>${c}</strong>, your leave request has been reviewed and officially approved.
            </p>
          </div>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin-bottom: 20px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Staff ID:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: 700; text-align: right; font-family: monospace;">${d}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Leave Type:</td>
                <td style="padding: 6px 0; color: #059669; font-weight: 700; text-align: right;">${g}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">From Date:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: 700; text-align: right;">${e}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">To Date:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: 700; text-align: right;">${f}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Approver Remarks:</td>
                <td style="padding: 6px 0; color: #0f172a; font-style: italic; text-align: right;">${h}</td>
              </tr>
            </table>
          </div>

          <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 12px; margin-bottom: 20px; font-size: 13px; color: #065f46; line-height: 1.4;">
            🔒 <strong>Duty Roster Notice:</strong> Your duty roster and Security Gate Kiosk records have been automatically updated with official <strong>Approved Leave (Non-Amended)</strong> status for the specified period.
          </div>

          <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #94a3b8; text-align: center;">
            For queries or extensions, please contact the HR Management Department at mail@godwinhotels.com.
          </p>
        </div>

        <div style="background: #f1f5f9; padding: 14px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
          Hotel Grand Godwin &amp; Hotel Godwin Deluxe • Arakashan Road, Pahar Ganj, New Delhi - 110055
        </div>
      </div>
    `;return await n.sendMail({from:`"${m}" <${k}>`,to:a,subject:`✅ Leave Request Approved (${e} to ${f}) - Godwin Hotels`,html:o}),{success:!0,message:`Leave approval notice dispatched to ${a}`}}catch(a){return console.error("Failed to send leave approval email:",a),{success:!1,message:"Failed to send leave approval email",error:a.message}}}])}];

//# sourceMappingURL=src_lib_email_ts_0_r3dgdgj_guw._.js.map