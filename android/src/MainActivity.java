package at.fortschritt.connect;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.health.connect.*;
import android.health.connect.datatypes.StepsRecord;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.widget.*;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import static at.fortschritt.connect.StepHistory.*;
import java.time.*;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import javax.crypto.Cipher;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;
import org.json.JSONArray;
import java.util.TreeMap;

public class MainActivity extends Activity {
 static final String STEPS="android.permission.health.READ_STEPS", HISTORY="android.permission.health.READ_HEALTH_DATA_HISTORY";
 static final int INK=0xff162a2d, GREY=0xff4b6267, ORANGE=0xffda4317, PAPER=0xfff6f9fa;
 LinearLayout column; TextView status; Button connect,send,file,history,cancel;
 static final int REQUESTED=-3;
 LocalDate rangeStart,rangeEnd;
 int selectedYear=0; // 0 = current + previous year
 int requestId=0;
 boolean allRequested,compactSupported,dayOnly,badRange;
 LocalDate minuteDay;
 JSONArray minuteSteps;
 JSONObject days;
 String secret; boolean busy=false;
 int dp(int d){return Math.round(getResources().getDisplayMetrics().density*d);}
 boolean has(String name){return checkSelfPermission(name)==PackageManager.PERMISSION_GRANTED;}
 void add(View v,int margin,int height){
  LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,height);lp.topMargin=dp(margin);column.addView(v,lp);
 }
 TextView text(String value,int size,int color,boolean bold){
  TextView v=new TextView(this);v.setText(value);v.setTextSize(size);v.setTextColor(color);v.setLineSpacing(0,1.14f);
  if(bold)v.setTypeface(Typeface.DEFAULT_BOLD);add(v,14,-2);return v;
 }
 Button button(String name,int color,View.OnClickListener cb){
  Button b=new Button(this);b.setAllCaps(false);b.setText(name);b.setTextSize(15);b.setTypeface(Typeface.DEFAULT_BOLD);b.setTextColor(Color.WHITE);
  GradientDrawable bg=new GradientDrawable();bg.setColor(color);bg.setCornerRadius(dp(15));b.setBackground(bg);b.setOnClickListener(cb);add(b,12,dp(52));return b;
 }
 protected void onCreate(Bundle bundle){
  super.onCreate(bundle);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  ScrollView scroll=new ScrollView(this);column=new LinearLayout(this);column.setOrientation(LinearLayout.VERTICAL);column.setPadding(dp(24),dp(22),dp(24),dp(28));
  scroll.setBackgroundColor(PAPER);scroll.addView(column);setContentView(scroll);
  Uri u=getIntent().getData();
  if(u!=null && "fortschritt-hc".equals(u.getScheme()) && "read".equals(u.getHost()) && u.getPath()!=null && u.getPath().matches("/[0-9a-f]{64}"))secret=u.getPath().substring(1);
  if(secret!=null){
   String choice=u.getQueryParameter("history");
   allRequested="all".equals(choice);
   compactSupported=allRequested||"choose".equals(choice);
   dayOnly="day".equals(choice);
   if("choose".equals(choice)){
    try{
     LocalDate a=LocalDate.parse(u.getQueryParameter("from")),b=LocalDate.parse(u.getQueryParameter("to"));
     if(a.getYear()>=FIRST_YEAR&&!b.isBefore(a)&&!b.isAfter(today())){
      rangeStart=a;rangeEnd=b;selectedYear=REQUESTED;
     }
    }catch(RuntimeException ignored){}
    badRange=(u.getQueryParameter("from")!=null||u.getQueryParameter("to")!=null)&&rangeStart==null;
   }
   if(dayOnly||"choose".equals(choice)){
    try{
     LocalDate d=LocalDate.parse(u.getQueryParameter("clock"));
     if(d.getYear()>=FIRST_YEAR&&!d.isAfter(today())&&(dayOnly||d.equals(today())||d.equals(rangeStart)&&d.equals(rangeEnd)))minuteDay=d;
    }catch(RuntimeException ignored){}
   }
  }
  ImageView logo=new ImageView(this);logo.setImageResource(getApplicationInfo().logo);logo.setContentDescription("fort.schritt");logo.setScaleType(ImageView.ScaleType.FIT_START);add(logo,3,dp(58));
  text(dayOnly?"Uhrzeiten für Reiseziele":allRequested?"Alle verfügbaren Jahre":"Schritte aus Health Connect",20,INK,true);
  text(dayOnly?"Connect liest für "+minuteLabel()+" die Tagessumme und die Schritte pro Minute. Daraus schätzt fort.schritt die Uhrzeit, zu der du deine Ziele erreicht hast.":allRequested?"Connect sucht ab 2000 nach Tageswerten in Health Connect. Lass die App geöffnet. In fort.schritt prüfst du alle Jahre gemeinsam, bevor du sie übernimmst.":"Erlaube deiner Fitness-App, Schritte in Health Connect zu speichern. "+(rangeStart!=null?"Den Zeitraum legst du in fort.schritt fest. ":"Ohne Verlaufsfreigabe liest Connect die letzten 30 Tage. ")+"Du übergibst Tageswerte"+(minuteDay!=null?" und für "+minuteLabel()+" auch Schritte pro Minute, sofern der Tag enthalten ist.":"."),15,GREY,false);
  status=text("",15,ORANGE,true);
  connect=button("Schritte freigeben",INK,v->requestPermissions(new String[]{STEPS},1));
  history=button("Ältere Tage freigeben · optional",GREY,v->requestPermissions(new String[]{HISTORY},2));
  if(allRequested)selectedYear=ALL;
  send=button(secret==null?"fort.schritt öffnen":"Tageswerte an fort.schritt übergeben",ORANGE,v->{if(secret==null)launch("health");else read(true);});
  file=button("Als JSON speichern",INK,v->read(false));
  cancel=button("Abruf abbrechen",GREY,v->cancelRead());
  cancel.setVisibility(View.GONE);
  text("Datenschutz",16,INK,true);
  text("Dieser Helfer hat keinen Internetzugriff. Erst nach deinem Tippen übergibt er die verschlüsselten Werte an fort.schritt. Die Datei enthält dagegen lesbare Schrittzahlen. Die Web-App nutzt deine Daten für Strecken, Ziele und optional den Geräteabgleich und Wettkämpfe. Du kannst die Leserechte in den Android-Einstellungen unter Health Connect widerrufen.",14,GREY,false);
  if(secret==null)text("Für die direkte Übernahme starte in der Web-App unter „Schritte & Health Connect“ den Abruf. Alternativ kannst du die gespeicherte Datei dort importieren.",14,GREY,false);
 }
 protected void onResume(){super.onResume();refresh();}
 public void onRequestPermissionsResult(int code,String[] names,int[] grants){super.onRequestPermissionsResult(code,names,grants);refresh();}
 String minuteLabel(){
  return minuteDay==null?"den gewählten Tag":minuteDay.format(java.time.format.DateTimeFormatter.ofPattern("dd.MM.yyyy"));
 }
 boolean needsHistory(){
  LocalDate earliest=today().minusDays(29);
  return allRequested||selectedYear==ALL||dayOnly&&minuteDay!=null&&minuteDay.isBefore(earliest)||
    selectedYear==REQUESTED&&rangeStart.isBefore(earliest);
 }
 void refresh(){
  boolean ok=has(STEPS);connect.setVisibility(ok?View.GONE:View.VISIBLE);
  boolean available=true;try{getPackageManager().getPermissionInfo(HISTORY,0);}catch(Exception e){available=false;}
  history.setVisibility(ok&&available&&!has(HISTORY)&&(needsHistory()||secret==null)?View.VISIBLE:View.GONE);
  history.setText(needsHistory()?"Ältere Tage freigeben":"Ältere Tage freigeben · optional");
  boolean extended=has(HISTORY),canRead=ok&&!badRange&&(!needsHistory()||extended)&&(!dayOnly||minuteDay!=null);
  file.setVisibility(canRead?View.VISIBLE:View.GONE);
  send.setVisibility(canRead||secret==null?View.VISIBLE:View.GONE);
  send.setText(secret==null?"fort.schritt öffnen":dayOnly?"Tagesverlauf übergeben":selectedYear==ALL?"Alle Jahre übergeben":"Tageswerte an fort.schritt übergeben");
  if(busy)return;
  if(!ok)status.setText("Schritte sind noch nicht freigegeben.");
  else if(badRange||dayOnly&&minuteDay==null)status.setText("Ungültiger Zeitraum. Bitte starte den Abruf in fort.schritt erneut.");
  else if(selectedYear==REQUESTED&&needsHistory()&&!extended)status.setText(requestedLabel()+" · Für diesen Zeitraum brauchst du die Freigabe für ältere Tage. Alternativ kannst du in fort.schritt die letzten 30 Tage wählen.");
  else if(needsHistory()&&!extended)status.setText(available?"Bitte gib zuerst ältere Tage frei.":"Dieses Gerät bietet keine Verlaufsfreigabe an. Wähle in fort.schritt „Letzte 30 Tage“.");
  else status.setText("Bereit · "+(dayOnly?minuteLabel():periodName()));
 }
 protected void onStop(){
  if(busy)cancelRead();
  super.onStop();
 }
 static LocalDate today(){return LocalDate.now(ZoneId.of("Europe/Vienna"));}
 String requestedLabel(){
  java.time.format.DateTimeFormatter f=java.time.format.DateTimeFormatter.ofPattern("dd.MM.yyyy");
  if(rangeStart.equals(rangeEnd))return rangeStart.format(f);
  return rangeStart.format(f)+" – "+rangeEnd.format(f);
 }
 String periodName(){
  if(dayOnly)return minuteLabel();
  if(selectedYear==REQUESTED)return requestedLabel();
  if(selectedYear==ALL)return "Alle verfügbaren Jahre";
  if(!has(HISTORY)||selectedYear==LAST_30)return "letzte 30 Tage";
  if(selectedYear==0)return (today().getYear()-1)+" bis heute";
  return String.valueOf(selectedYear);
 }
 List<StepHistory.Window> selectedWindows(){
  if(dayOnly)return java.util.Collections.singletonList(new StepHistory.Window(minuteDay,minuteDay.plusDays(1)));
  if(selectedYear!=REQUESTED)return StepHistory.plan(today(),has(HISTORY),selectedYear);
  List<StepHistory.Window> windows=new java.util.ArrayList<>();
  LocalDate until=rangeEnd.plusDays(1);
  while(until.isAfter(rangeStart)){
   LocalDate jan=until.minusDays(1).withDayOfYear(1);
   LocalDate from=jan.isBefore(rangeStart)?rangeStart:jan;
   windows.add(new StepHistory.Window(from,until));until=from;
  }
  return windows;
 }
 void waitState(boolean active,String s){
  busy=active;
  for(Button b:new Button[]{file,send,history,connect})b.setEnabled(!active);
  cancel.setVisibility(active?View.VISIBLE:View.GONE);
  column.setKeepScreenOn(active);
  status.setText(s);
 }
 void cancelRead(){
  if(!busy)return;
  requestId++;days=null;minuteSteps=null;
  waitState(false,"Abruf abgebrochen. Keine Daten übergeben.");
 }
 void read(boolean toWeb){
  if(busy)return;
  if(badRange||!has(STEPS)||needsHistory()&&!has(HISTORY)||dayOnly&&minuteDay==null){refresh();return;}
  minuteSteps=null;
  List<StepHistory.Window> windows=selectedWindows();
  days=new JSONObject();waitState(true,"Lese Tageswerte …");
  batch(++requestId,windows,0,toWeb);
 }
 interface Result {
  void success(Map<LocalDate,Long> values);
  void failure(String reason);
 }
 // Keep Health Connect access separate from sequencing and the final handoff.
 void query(StepHistory.Window window,Result callback){
  LocalTimeRangeFilter bounds=new LocalTimeRangeFilter.Builder().setStartTime(window.from.atStartOfDay()).setEndTime(window.until.atStartOfDay()).build();
  AggregateRecordsRequest<Long> request=new AggregateRecordsRequest.Builder<Long>(bounds).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
  getSystemService(HealthConnectManager.class).aggregateGroupByPeriod(request,Period.ofDays(1),getMainExecutor(),new OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<Long>>,HealthConnectException>(){
   public void onResult(List<AggregateRecordsGroupedByPeriodResponse<Long>> results){
    Map<LocalDate,Long> values=new LinkedHashMap<>();
    try{
     for(AggregateRecordsGroupedByPeriodResponse<Long> bucket:results){
      Long n=bucket.get(StepsRecord.STEPS_COUNT_TOTAL);
      if(n!=null)values.put(bucket.getStartTime().toLocalDate(),n);
     }
    }catch(Exception e){callback.failure("Tageswerte konnten nicht gelesen werden.");return;}
    callback.success(values);
   }
   public void onError(HealthConnectException e){callback.failure("Health Connect meldet Fehler "+e.getErrorCode()+". Prüfe die Freigaben und versuche es später erneut.");}
  });
 }
 void batch(int id,List<StepHistory.Window> windows,int i,boolean toWeb){
  StepHistory.Window window=windows.get(i);
  if(selectedYear==ALL)status.setText("Prüfe "+window.from.getYear()+" · "+(i+1)+" von "+windows.size()+" Jahren\n"+days.length()+" Tageswerte gefunden");
  Result callback=new Result(){
   boolean current(){return busy&&requestId==id&&!isFinishing()&&!isDestroyed();}
   public void success(Map<LocalDate,Long> values){
    if(!current())return;
    if(!has(STEPS)||(selectedYear==ALL||needsHistory())&&!has(HISTORY)){failure("Lesefreigabe fehlt.");return;}
    try{
     for(Map.Entry<LocalDate,Long> entry:values.entrySet()){
      LocalDate d=entry.getKey();
      if(!d.isBefore(window.from)&&d.isBefore(window.until)&&entry.getValue()!=null)
       days.put(d.toString(),entry.getValue().longValue());
     }
     if(i+1<windows.size())batch(id,windows,i+1,toWeb);
     else if(toWeb&&minuteDay!=null&&selectedYear!=ALL&&days.length()<=800&&days.optLong(minuteDay.toString())>0){
      status.setText("Lese Minutenwerte für "+minuteLabel()+" …");
      ZoneId zone=ZoneId.of("Europe/Vienna");
      collectMinutes(id,minuteDay.atStartOfDay(zone).toInstant(),minuteDay.plusDays(1).atStartOfDay(zone).toInstant(),new TreeMap<>());
     }else deliver(toWeb);
    }catch(Exception e){
     days=null;
     waitState(false,"Übergabe fehlgeschlagen. Du kannst alle Werte als JSON speichern und die Datei in fort.schritt importieren.");
    }
   }
   public void failure(String reason){
    if(!current())return;
    days=null;
    waitState(false,"Abruf "+window.from.getYear()+" abgebrochen. Keine Daten übergeben. "+reason);
   }
  };
  try{query(window,callback);}
  catch(Exception e){callback.failure("Health Connect ist nicht verfügbar. Bitte prüfe die Android-Einstellungen.");}
 }
 interface MinuteResult {
  void success(Map<Long,Long> values);
  void failure();
 }
 // Keep binder responses small. Instant bounds cover 23- and 25-hour days.
 void queryMinutes(Instant start,Instant end,MinuteResult cb){
  TimeInstantRangeFilter bounds=new TimeInstantRangeFilter.Builder().setStartTime(start).setEndTime(end).build();
  AggregateRecordsRequest<Long> request=new AggregateRecordsRequest.Builder<Long>(bounds).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
  getSystemService(HealthConnectManager.class).aggregateGroupByDuration(request,Duration.ofMinutes(1),getMainExecutor(),new OutcomeReceiver<List<AggregateRecordsGroupedByDurationResponse<Long>>,HealthConnectException>(){
   public void onResult(List<AggregateRecordsGroupedByDurationResponse<Long>> results){
    Map<Long,Long> values=new TreeMap<>();
    try{
     for(AggregateRecordsGroupedByDurationResponse<Long> bucket:results){
      Long n=bucket.get(StepsRecord.STEPS_COUNT_TOTAL);
      Instant t=bucket.getStartTime();
      if(n!=null&&n>0&&!t.isBefore(start)&&t.isBefore(end))values.put(t.getEpochSecond()/60,n);
     }
    }catch(Exception e){cb.failure();return;}
    cb.success(values);
   }
   public void onError(HealthConnectException e){cb.failure();}
  });
 }
 void collectMinutes(int id,Instant from,Instant until,Map<Long,Long> series){
  Instant next=from.plus(Duration.ofHours(6));
  Instant end=next.isBefore(until)?next:until;
  MinuteResult callback=new MinuteResult(){
   boolean current(){return busy&&requestId==id&&!isFinishing()&&!isDestroyed();}
   void finishRead(){
    if(!current())return;
    if(!has(STEPS)||needsHistory()&&!has(HISTORY)){days=null;minuteSteps=null;waitState(false,"Lesefreigabe fehlt.");return;}
    try{deliver(true);}catch(Exception e){waitState(false,"Übergabe fehlgeschlagen. Bitte versuche es erneut.");}
   }
   public void success(Map<Long,Long> values){
    if(!current())return;
    for(Map.Entry<Long,Long> e:values.entrySet()){
     long minute=e.getKey(),n=e.getValue();
     if(minute>=from.getEpochSecond()/60&&minute<end.getEpochSecond()/60&&n>0)series.put(minute,n);
    }
    if(end.isBefore(until)){collectMinutes(id,end,until,series);return;}
    minuteSteps=new JSONArray();
    for(Map.Entry<Long,Long> e:series.entrySet())minuteSteps.put(new JSONArray().put(e.getKey().longValue()).put(e.getValue().longValue()));
    finishRead();
   }
   public void failure(){if(current()){minuteSteps=null;finishRead();}}
  };
  try{queryMinutes(from,end,callback);}catch(Exception e){callback.failure();}
 }
 void deliver(boolean toWeb)throws Exception{
  if(days.length()==0){waitState(false,"Keine Tageswerte für den gewählten Zeitraum. Prüfe, ob OHealth für diesen Zeitraum Schritte in Health Connect gespeichert hat.");return;}
  waitState(false,days.length()+" Tageswerte gelesen · "+periodName());
  if(!toWeb){
   Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,"FortSchritt_"+(selectedYear==ALL?"Alle_Jahre_":selectedYear>0?selectedYear+"_":"")+today()+".json");
   startActivityForResult(i,11);return;
  }
  byte[] key=new byte[32];for(int i=0;i<32;i++)key[i]=(byte)Integer.parseInt(secret.substring(2*i,2*i+2),16);
  Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(key,"AES"));
  boolean packed=compactSupported&&(selectedYear==ALL||selectedYear==REQUESTED&&days.length()>800);
  JSONObject handoff=packed?StepHistory.pack(days):days;
  if(minuteDay!=null&&!packed&&days.has(minuteDay.toString())){
   handoff=new JSONObject().put("format","fort.minutes.1").put("day",minuteDay.toString()).put("days",days)
     .put("slots",minuteSteps==null?new JSONArray():minuteSteps);
  }
  byte[] enc=cipher.doFinal(handoff.toString().getBytes(StandardCharsets.UTF_8)),iv=cipher.getIV();
  if(iv.length!=12)throw new IllegalStateException();
  byte[] buf=new byte[iv.length+enc.length];System.arraycopy(iv,0,buf,0,iv.length);System.arraycopy(enc,0,buf,iv.length,enc.length);
  launch("hc="+Base64.encodeToString(buf,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING));
 }
 void launch(String hash){
  if(PwaLauncher.open(this,hash))finish();
  else waitState(false,"fort.schritt lässt sich nicht öffnen. Du kannst die Werte als JSON speichern.");
 }
 protected void onActivityResult(int requestCode,int resultCode,Intent data){
  super.onActivityResult(requestCode,resultCode,data);
  if(requestCode==11&&resultCode==RESULT_OK&&data!=null&&data.getData()!=null&&days!=null){
   try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){out.write(days.toString().getBytes(StandardCharsets.UTF_8));waitState(false,"Datei gespeichert. Importiere sie in fort.schritt.");}
   catch(Exception e){waitState(false,"Datei konnte nicht gespeichert werden.");}
  }
 }
}
