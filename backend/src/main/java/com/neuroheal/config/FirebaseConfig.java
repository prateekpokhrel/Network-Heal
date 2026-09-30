package com.neuroheal.config;
import com.google.auth.oauth2.GoogleCredentials; import com.google.firebase.*; import org.springframework.beans.factory.annotation.Value; import org.springframework.context.annotation.*; import java.io.*;
@Configuration public class FirebaseConfig {
 @Bean @Conditional(FirebaseEnabledCondition.class) FirebaseApp firebaseApp(@Value("${app.firebase.service-account-path}") String path) throws IOException {
   try{return FirebaseApp.getInstance();}catch(IllegalStateException ignored){}
   try(InputStream in=new FileInputStream(path)){return FirebaseApp.initializeApp(FirebaseOptions.builder().setCredentials(GoogleCredentials.fromStream(in)).build());}
 }
}
