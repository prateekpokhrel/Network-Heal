package com.neuroheal.security;
import com.google.firebase.auth.FirebaseAuth; import com.google.firebase.auth.FirebaseToken; import jakarta.servlet.*; import jakarta.servlet.http.*; import org.springframework.beans.factory.annotation.Value; import org.springframework.stereotype.Component; import org.springframework.web.filter.OncePerRequestFilter; import java.io.IOException;
@Component public class FirebaseAuthFilter extends OncePerRequestFilter {
 @Value("${app.firebase.enabled:false}") boolean enabled;
 @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException{
   if(!enabled || req.getRequestURI().startsWith("/actuator") || req.getRequestURI().equals("/api/health")){chain.doFilter(req,res);return;}
   String h=req.getHeader("Authorization"); if(h==null||!h.startsWith("Bearer ")){res.sendError(401,"Firebase ID token required");return;}
   try{FirebaseToken t=FirebaseAuth.getInstance().verifyIdToken(h.substring(7)); req.setAttribute("firebaseUid",t.getUid()); req.setAttribute("firebaseEmail",t.getEmail()); chain.doFilter(req,res);}catch(Exception e){res.sendError(401,"Invalid Firebase ID token");}
 }
}
