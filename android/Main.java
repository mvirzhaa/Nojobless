package id.nojobless.live;
import android.app.Activity;
import android.os.*;
import android.webkit.*;
import android.location.*;
import android.hardware.*;
import android.view.*;
import android.Manifest.permission;
import android.content.Intent;
import org.json.JSONObject;
import java.util.Arrays;
public class Main extends Activity implements SensorEventListener,LocationListener {
 static final String HOST="https://app.nojobless.invalid";
 WebView web;
 LocationManager locations;
 SensorManager sensors;
 boolean gps,moving,foreground;
 long tick;
 float declination;
 static volatile Main current;
 Intent pending;
 static void ended(String why){Main m=current;if(m!=null)m.runOnUiThread(()->m.js("window.shareEnded?.("+JSONObject.quote(why)+")"));}
 void js(String src){if(web!=null)web.evaluateJavascript(src,null);}
 public void onCreate(Bundle b){
  super.onCreate(b);
  current=this;
  locations=(LocationManager)getSystemService(LOCATION_SERVICE);
  sensors=(SensorManager)getSystemService(SENSOR_SERVICE);
  web=new WebView(this);
  setContentView(web);
  web.setOnApplyWindowInsetsListener((v,in)->{
   v.setPadding(in.getSystemWindowInsetLeft(),in.getSystemWindowInsetTop(),in.getSystemWindowInsetRight(),in.getSystemWindowInsetBottom());return in;
  });
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.getSettings().setMediaPlaybackRequiresUserGesture(false);
  web.getSettings().setUserAgentString(web.getSettings().getUserAgentString()+" NojoblessLive/1.0");
  web.addJavascriptInterface(new Bridge(),"NativeNJ");
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
   public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    if(r.getUrl().toString().equals(HOST+"/"))try{
     return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));
    }catch(Exception ex){return null;}
    return null;
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   public void onPermissionRequest(PermissionRequest r){
    if(HOST.equals(r.getOrigin().toString().replaceAll("/$",""))&&checkSelfPermission(permission.CAMERA)==0&&Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
     r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
    else r.deny();
   }
  });
  web.loadUrl(HOST+"/");
 }
 public class Bridge {
  @JavascriptInterface public String server(){return getSharedPreferences("nj",0).getString("server","");}
  @JavascriptInterface public void remember(String url){if(url.startsWith("https://"))getSharedPreferences("nj",0).edit().putString("server",url).apply();}
  @JavascriptInterface public void minimize(){runOnUiThread(()->moveTaskToBack(true));}
  @JavascriptInterface public void camera(){runOnUiThread(()->{
   if(checkSelfPermission(permission.CAMERA)!=0)requestPermissions(new String[]{permission.CAMERA},20);
   else js("window.camNJ?.()");
  });}
  @JavascriptInterface public void startGPS(){runOnUiThread(()->{
   gps=true;
   if(checkSelfPermission(permission.ACCESS_FINE_LOCATION)!=0)requestPermissions(new String[]{permission.ACCESS_FINE_LOCATION,permission.ACCESS_COARSE_LOCATION},10);
   else update();
  });}
  @JavascriptInterface public void stopGPS(){runOnUiThread(()->{gps=false;locations.removeUpdates(Main.this);});}
  @JavascriptInterface public void motion(boolean on){runOnUiThread(()->{moving=on;update();});}
  // Berbagi lokasi langsung di latar belakang (layanan Android) sampai dimatikan.
  @JavascriptInterface public void startShare(String url,String token,int post,int viewer,int user,String name){runOnUiThread(()->{
   if(url==null||!url.startsWith("https://")||token==null||token.isEmpty()||post<=0){ended("fail:Data berbagi tidak valid.");return;}
   if(checkSelfPermission(permission.ACCESS_FINE_LOCATION)!=0){ended("fail:Izinkan lokasi presisi lalu coba lagi.");return;}
   pending=new Intent(Main.this,ShareService.class).putExtra("url",url).putExtra("token",token).putExtra("post",post).putExtra("viewer",viewer).putExtra("uid",user).putExtra("name",name==null?"":name);
   if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(permission.POST_NOTIFICATIONS)!=0)requestPermissions(new String[]{permission.POST_NOTIFICATIONS},30);
   else launch();
  });}
  @JavascriptInterface public void stopShare(){runOnUiThread(()->{ShareService s=ShareService.instance;if(s!=null)s.finish("off");});}
  @JavascriptInterface public String shareInfo(){
   if(!ShareService.running)return "";
   try{return new JSONObject().put("id",ShareService.post).put("viewer",ShareService.viewer).put("uid",ShareService.uid).put("name",ShareService.label).toString();}
   catch(Exception e){return "";}
  }
 }
 void launch(){
  Intent i=pending;pending=null;
  if(i==null)return;
  try{startForegroundService(i);}catch(Exception e){ended("fail:Tidak dapat memulai berbagi latar belakang.");}
 }
 public void onRequestPermissionsResult(int code,String[] perms,int[] status){
  super.onRequestPermissionsResult(code,perms,status);
  if(code==20)js("window.camNJ?.()");
  if(code==30){if(checkSelfPermission(permission.POST_NOTIFICATIONS)==0)launch();else{pending=null;ended("fail:Izinkan notifikasi agar berbagi latar belakang dapat dimatikan.");}}
  if(code==10&&checkSelfPermission(permission.ACCESS_FINE_LOCATION)!=0)js("window.gpsFail?.('Izinkan lokasi presisi lalu masuk kembali.')");
  update();
 }
 void update(){
  sensors.unregisterListener(this);
  locations.removeUpdates(this);
  if(!foreground)return;
  if(moving)sensors.registerListener(this,sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR),SensorManager.SENSOR_DELAY_GAME);
  if(gps&&checkSelfPermission(permission.ACCESS_FINE_LOCATION)==0){
   for(String provider:new String[]{"gps","network"})if(locations.getAllProviders().contains(provider))
    locations.requestLocationUpdates(provider,1500,0,this);
  }
 }
 long lastGps;
 public void onLocationChanged(Location p){
  if((SystemClock.elapsedRealtimeNanos()-p.getElapsedRealtimeNanos())>15000000000L)return;
  long now=SystemClock.elapsedRealtime();
  if(p.getProvider().equals("gps"))lastGps=now;
  else if(lastGps>0&&now-lastGps<9000)return;
  declination=new GeomagneticField((float)p.getLatitude(),(float)p.getLongitude(),(float)p.getAltitude(),System.currentTimeMillis()).getDeclination();
  js("window.gotFix?.({lat:"+p.getLatitude()+",lon:"+p.getLongitude()+",accuracy:"+p.getAccuracy()+",alt:"+(p.hasAltitude()?p.getAltitude():"null")+",vertical:"+(p.hasVerticalAccuracy()?p.getVerticalAccuracyMeters():"null")+"})");
 }
 public void onProviderEnabled(String p){}
 public void onProviderDisabled(String p){}
 public void onStatusChanged(String p,int s,Bundle b){}
 public void onAccuracyChanged(Sensor s,int a){}
 public void onSensorChanged(SensorEvent event){
  if(event.timestamp-tick<70000000)return;
  tick=event.timestamp;
  float[] m=new float[9];
  SensorManager.getRotationMatrixFromVector(m,event.values);
  double d=Math.toRadians(declination);
  for(int i=0;i<3;i++){
   float x=m[i],y=m[i+3];
   m[i]=(float)(x*Math.cos(d)+y*Math.sin(d));
   m[i+3]=(float)(y*Math.cos(d)-x*Math.sin(d));
  }
  js("window.poseNJ?.("+Arrays.toString(m)+")");
 }
 protected void onDestroy(){if(current==this)current=null;super.onDestroy();}
 protected void onStop(){js("window.njPause?.()");super.onStop();}
 protected void onPause(){foreground=false;update();web.onPause();super.onPause();}
 protected void onResume(){super.onResume();foreground=true;web.onResume();js("window.njResume?.()");update();}
 public void onBackPressed(){js("window.njBack?.()");}
}
