package id.nojobless.live;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.location.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

// Layanan latar belakang: menyiarkan posisi langsung agar pengguna dapat dipindai
// sampai dimatikan (tombol di aplikasi atau tombol Matikan pada notifikasi).
// Tidak ada batas waktu otomatis. Berhenti sendiri hanya jika publikasi berakhir,
// sesi tidak valid, atau proses dihentikan sistem.
public class ShareService extends Service implements LocationListener {
 static final String CHANNEL="share",STOP="id.nojobless.live.STOP";
 static volatile boolean running;
 static volatile ShareService instance;
 static volatile int post,viewer,uid;
 static volatile String label="";
 volatile String base="",token="";
 volatile Location gpsFix,netFix;
 volatile long gpsAt;
 volatile boolean alive;
 Thread sender;
 PowerManager.WakeLock lock;
 LocationManager locations;

 public IBinder onBind(Intent i){return null;}

 public int onStartCommand(Intent in,int flags,int startId){
  if(in==null||STOP.equals(in.getAction())){finish("off");return START_NOT_STICKY;}
  stopWork();
  base=in.getStringExtra("url");token=in.getStringExtra("token");
  post=in.getIntExtra("post",0);viewer=in.getIntExtra("viewer",0);uid=in.getIntExtra("uid",0);
  label=in.getStringExtra("name");if(label==null)label="";
  if(base==null||token==null||!base.startsWith("https://")||post<=0){finish("fail:Data berbagi tidak valid.");return START_NOT_STICKY;}
  base=base.replaceAll("/+$","");
  instance=this;
  try{
   NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
   nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Berbagi lokasi",NotificationManager.IMPORTANCE_LOW));
   Intent open=getPackageManager().getLaunchIntentForPackage(getPackageName());
   Intent stop=new Intent(this,ShareService.class).setAction(STOP);
   int icon=getResources().getIdentifier("notif","drawable",getPackageName());
   Notification n=new Notification.Builder(this,CHANNEL)
    .setSmallIcon(icon)
    .setContentTitle("Nojobless Live aktif")
    .setContentText("Lokasi Anda dibagikan agar dapat dipindai.")
    .setOngoing(true)
    .setContentIntent(PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT))
    .addAction(0,"Matikan",PendingIntent.getService(this,1,stop,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT))
    .build();
   if(Build.VERSION.SDK_INT>=29)startForeground(7,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
   else startForeground(7,n);
  }catch(Exception e){finish("fail:Tidak dapat memulai berbagi latar belakang.");return START_NOT_STICKY;}
  running=true;alive=true;
  lock=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"nojobless:share");
  lock.acquire();
  locations=(LocationManager)getSystemService(LOCATION_SERVICE);
  try{
   for(String provider:new String[]{"gps","network","fused"})if(locations.getAllProviders().contains(provider))
    locations.requestLocationUpdates(provider,1500,0,this,Looper.getMainLooper());
  }catch(SecurityException e){finish("fail:Izinkan lokasi presisi lalu coba lagi.");return START_NOT_STICKY;}
  sender=new Thread(()->{
   while(alive){
    Location p=best();
    if(p!=null&&p.getAccuracy()<=35&&age(p)<=15000000000L){
     String why=send(p);
     if(why!=null){finish(why);return;}
    }
    try{Thread.sleep(4000);}catch(InterruptedException e){return;}
   }
  });
  sender.start();
  return START_NOT_STICKY;
 }

 static long age(Location p){long e=p.getElapsedRealtimeNanos();return e>0?SystemClock.elapsedRealtimeNanos()-e:0;}

 Location best(){
  Location g=gpsFix,n=netFix;
  if(g!=null&&SystemClock.elapsedRealtime()-gpsAt<9000)return g;
  if(g==null)return n;
  if(n==null)return g;
  return n.getElapsedRealtimeNanos()>g.getElapsedRealtimeNanos()?n:g;
 }

 public void onLocationChanged(Location p){
  if(age(p)>15000000000L)return;
  if("gps".equals(p.getProvider())){gpsFix=p;gpsAt=SystemClock.elapsedRealtime();}
  else netFix=p;
 }
 public void onProviderEnabled(String p){}
 public void onProviderDisabled(String p){}
 public void onStatusChanged(String p,int s,Bundle b){}

 // Mengembalikan null jika lanjut, atau alasan berhenti: session, expired, error.
 String send(Location p){
  HttpURLConnection c=null;
  try{
   double alt=p.hasAltitude()?p.getAltitude():Double.NaN;
   String a=(!Double.isNaN(alt)&&alt>=-1000&&alt<=15000)?String.valueOf(alt):"null";
   String v=p.hasVerticalAccuracy()?String.valueOf(p.getVerticalAccuracyMeters()):"null";
   String body="{\"id\":"+post+",\"viewer\":"+(viewer>0?String.valueOf(viewer):"null")
    +",\"pos\":{\"lat\":"+p.getLatitude()+",\"lon\":"+p.getLongitude()+",\"accuracy\":"+p.getAccuracy()
    +",\"alt\":"+a+",\"vertical\":"+v+"}}";
   String text=request("/live",body);
   if(text==null)return null;
   if(text.startsWith("401"))return "session";
   if(text.startsWith("429")||text.startsWith("5"))return null;
   if(text.contains("\"error\""))return text.contains("berakhir")?"expired":"error";
   return null;
  }catch(Exception e){return null;}
 }

 // Hasil: kode HTTP diikuti isi respons, atau null jika jaringan gagal.
 String request(String path,String body){
  HttpURLConnection c=null;
  try{
   c=(HttpURLConnection)new URL(base+path).openConnection();
   c.setConnectTimeout(8000);c.setReadTimeout(8000);
   c.setRequestMethod("POST");c.setDoOutput(true);
   c.setRequestProperty("Content-Type","application/json");
   c.setRequestProperty("Authorization","Bearer "+token);
   OutputStream o=c.getOutputStream();o.write(body.getBytes(StandardCharsets.UTF_8));o.close();
   int code=c.getResponseCode();
   InputStream s=code>=400?c.getErrorStream():c.getInputStream();
   ByteArrayOutputStream out=new ByteArrayOutputStream();
   if(s!=null){byte[] buf=new byte[1024];int n;while((n=s.read(buf))>0&&out.size()<8192)out.write(buf,0,n);s.close();}
   return code+" "+out.toString("UTF-8");
  }catch(Exception e){return null;}
  finally{if(c!=null)c.disconnect();}
 }

 void stopWork(){
  alive=false;
  if(sender!=null){sender.interrupt();sender=null;}
  if(locations!=null)try{locations.removeUpdates(this);}catch(Exception e){}
  if(lock!=null&&lock.isHeld())lock.release();
  gpsFix=null;netFix=null;
 }

 void finish(String why){
  boolean was=running;
  final String b=base,t=token;
  running=false;
  stopWork();
  instance=null;
  if(was&&!"session".equals(why)&&b!=null&&b.length()>0)new Thread(()->{
   HttpURLConnection c=null;
   try{
    c=(HttpURLConnection)new URL(b+"/stop").openConnection();
    c.setConnectTimeout(5000);c.setReadTimeout(5000);
    c.setRequestMethod("POST");c.setDoOutput(true);
    c.setRequestProperty("Content-Type","application/json");
    c.setRequestProperty("Authorization","Bearer "+t);
    OutputStream o=c.getOutputStream();o.write("{}".getBytes(StandardCharsets.UTF_8));o.close();
    c.getResponseCode();
   }catch(Exception e){}
   finally{if(c!=null)c.disconnect();}
  }).start();
  Main.ended(why);
  stopForeground(Service.STOP_FOREGROUND_REMOVE);
  stopSelf();
 }

 public void onDestroy(){
  running=false;
  stopWork();
  instance=null;
  super.onDestroy();
 }
}
