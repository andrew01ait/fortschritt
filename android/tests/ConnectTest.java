package at.fortschritt.connect;

import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.ApplicationInfo;
import android.content.pm.ActivityInfo;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import android.util.Base64;
import org.json.JSONObject;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import android.net.Uri;
import android.view.View;
import android.widget.ImageView;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=36)
public class ConnectTest {
    private static Intent readIntent(){
        return new Intent(Intent.ACTION_VIEW, Uri.parse("fortschritt-hc://read/" + "1".repeat(64)));
    }

    @Test public void opensFromLauncherWithoutPermissions() {
        Intent launch = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        try (var controller=Robolectric.buildActivity(MainActivity.class, launch).setup()) {
            MainActivity a=controller.get();
            assertFalse(a.isFinishing());
            assertEquals("Schritte sind noch nicht freigegeben.",a.status.getText().toString());
            assertEquals(View.VISIBLE,a.connect.getVisibility());
            assertNull(a.secret);
            assertEquals(View.GONE,a.file.getVisibility());
            assertNull(shadowOf(a).getNextStartedActivity());
        }
    }

    @Test public void waitsForPermissionOnWebHandoff() {
        try(var controller=Robolectric.buildActivity(MainActivity.class,readIntent()).setup()){
            MainActivity a=controller.get();
            assertEquals("1".repeat(64),a.secret);
            assertEquals(View.VISIBLE,a.connect.getVisibility());
            assertEquals(View.GONE,a.send.getVisibility());
            assertFalse(a.busy);
            assertNull(shadowOf(a).getNextStartedActivity());
        }
    }

    @Test public void readsOnlyRequestedYearAndRespectsHistoryPermission() {
        var day=java.time.LocalDate.of(2026,12,20);
        for (String[] row : new String[][]{
            {"0","2025-01-01","2026-12-21"}, {"2024","2024-01-01","2025-01-01"},
            {"2000","2000-01-01","2001-01-01"}, {"2026","2026-01-01","2026-12-21"},
            {"-1","2026-11-21","2026-12-21"}}) {
            var span=StepHistory.bounds(day,true,Integer.parseInt(row[0]));
            assertEquals(row[1],span[0].toString());
            assertEquals(row[2],span[1].toString());
        }
        var span=StepHistory.bounds(day,false,2024);
        assertEquals(day.minusDays(29),span[0]);
        assertEquals(day.plusDays(1),span[1]);
    }

    private static Intent request(String query){
        return new Intent(Intent.ACTION_VIEW,Uri.parse(readIntent().getDataString()+"?"+query));
    }

    @Test public void onlyWebAppDefinesRangeAndPermissionCannotBroadenIt() {
        var app=shadowOf(RuntimeEnvironment.getApplication());
        grantHistory();
        var permission=new android.content.pm.PermissionInfo();
        permission.name=MainActivity.HISTORY;
        permission.packageName="android";
        shadowOf(RuntimeEnvironment.getApplication().getPackageManager()).addPermissionInfo(permission);
        var intent=request("history=choose&from=2023-12-19&to=2024-02-29");
        try(var controller=Robolectric.buildActivity(FakeHistory.class,intent).setup()){
            var a=controller.get();
            assertEquals("19.12.2023 – 29.02.2024",a.periodName());
            assertEquals(2,a.selectedWindows().size());
            assertEquals("2024-03-01",a.selectedWindows().get(0).until.toString());
            assertEquals("2023-12-19",a.selectedWindows().get(1).from.toString());
            controller.recreate();
            a=controller.get();
            assertEquals("19.12.2023 – 29.02.2024",a.periodName());
            app.denyPermissions(MainActivity.HISTORY);
            a.refresh();a.read(true);
            assertEquals(View.GONE,a.send.getVisibility());
            assertTrue(a.queries.isEmpty());
            assertEquals(View.VISIBLE,a.history.getVisibility());
        }
        try(var c=Robolectric.buildActivity(FakeHistory.class,request("history=choose&from=invalid&to=2024-01-03")).setup()){
            var a=c.get();a.read(true);
            assertTrue(a.badRange);
            assertTrue(a.queries.isEmpty());
        }
    }

    @Test public void readyAfterPermission() {
        shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(MainActivity.STEPS);
        try(var controller=Robolectric.buildActivity(MainActivity.class,readIntent()).setup()){
            MainActivity a=controller.get();
            assertFalse(a.isFinishing());
            assertEquals(View.GONE,a.connect.getVisibility());
            assertEquals(View.VISIBLE,a.send.getVisibility());
            assertEquals(View.VISIBLE,a.file.getVisibility());
            assertFalse(a.busy);
            assertNull(shadowOf(a).getNextStartedActivity());
        }
    }

    @Test public void rendersLogoAndSurvivesRecreation() {
        try(var controller=Robolectric.buildActivity(MainActivity.class, new Intent(Intent.ACTION_MAIN)).setup()){
            MainActivity a=controller.recreate().get();
            assertEquals("at.fortschritt.connect",a.getPackageName());
            assertTrue(a.getApplicationInfo().logo!=0);
            assertNotNull(((ImageView)a.column.getChildAt(0)).getDrawable());
            assertFalse(a.isFinishing());
        }
    }
    private static final String WEBAPK = "org.chromium.webapk.forttest";

    private ResolveInfo app(String pkg, String start) {
        ApplicationInfo info = new ApplicationInfo();
        info.packageName = pkg;
        info.enabled = true;
        info.metaData = new Bundle();
        info.metaData.putString(PwaLauncher.META + "startUrl", start);
        info.metaData.putString(PwaLauncher.META + "scope", PwaLauncher.ROOT);
        ResolveInfo result = new ResolveInfo();
        result.activityInfo = new ActivityInfo();
        result.activityInfo.applicationInfo = info;
        result.activityInfo.packageName = pkg;
        result.activityInfo.name = "WebLauncher";
        result.activityInfo.exported = true;
        result.activityInfo.enabled = true;
        result.isDefault = true;
        return result;
    }

    private void register(Intent intent) {
        var pm = shadowOf(RuntimeEnvironment.getApplication().getPackageManager());
        pm.addResolveInfoForIntent(intent, app("org.chromium.webapk.different", "https://example.org/"));
        pm.addResolveInfoForIntent(intent, app(WEBAPK, PwaLauncher.ROOT));
    }

    @Test public void opensHealthScreenInInstalledWebApk() {
        register(PwaLauncher.view(""));
        try (var c = Robolectric.buildActivity(MainActivity.class, new Intent(Intent.ACTION_MAIN)).setup()) {
            MainActivity a = c.get();
            a.send.performClick();
            Intent out = shadowOf(a).getNextStartedActivity();
            assertEquals(WEBAPK, out.getPackage());
            assertEquals(Intent.ACTION_VIEW, out.getAction());
            assertTrue(out.hasCategory(Intent.CATEGORY_BROWSABLE));
            assertEquals(PwaLauncher.ROOT + "#health", out.getDataString());
            assertTrue(a.isFinishing());
        }
    }

    @Test public void returnsEncryptedStepsEvenIfOnlyTheLauncherListsTheWebApk() throws Exception {
        register(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER));
        try (var c = Robolectric.buildActivity(MainActivity.class, readIntent()).setup()) {
            MainActivity a = c.get();
            a.days = new JSONObject().put("2026-12-19", 8742);
            a.deliver(true);
            Intent out = shadowOf(a).getNextStartedActivity();
            assertEquals(WEBAPK, out.getPackage());
            assertEquals("https", out.getData().getScheme());
            assertEquals("fortschritt.endruuu.chatgpt.site", out.getData().getHost());
            assertNull(out.getData().getQuery());
            assertNull(out.getExtras());
            assertTrue(out.getDataString().startsWith(PwaLauncher.ROOT + "#hc="));
            assertFalse(out.getDataString().contains(a.secret));
            byte[] box = Base64.decode(out.getData().getFragment().substring(3), Base64.URL_SAFE | Base64.NO_WRAP);
            byte[] key = new byte[32];
            Arrays.fill(key, (byte)0x11);
            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, box, 0, 12));
            assertEquals(a.days.toString(), new String(aes.doFinal(box, 12, box.length - 12), StandardCharsets.UTF_8));
        }
    }

    @Test public void onlyMatchesThisWebApp() {
        assertTrue(PwaLauncher.matches(app(WEBAPK, PwaLauncher.ROOT + "?from=home").activityInfo.applicationInfo));
        assertFalse(PwaLauncher.matches(app(WEBAPK, PwaLauncher.ROOT + "other/").activityInfo.applicationInfo));
        assertFalse(PwaLauncher.matches(app(WEBAPK, "https://fortschritt.endruuu.chatgpt.site.example.org/").activityInfo.applicationInfo));
        assertFalse(PwaLauncher.matches(app("com.android.chrome", PwaLauncher.ROOT).activityInfo.applicationInfo));
        ApplicationInfo other = app(WEBAPK, PwaLauncher.ROOT).activityInfo.applicationInfo;
        other.metaData.putString(PwaLauncher.META + "scope", "https://other.example/");
        assertFalse(PwaLauncher.matches(other));
    }

    public static class TestActivity extends MainActivity {
        List<Intent> attempts = new ArrayList<>();
        boolean hasChrome = true;
        @Override public void startActivity(Intent i) {
            attempts.add(i);
            if (hasChrome && PwaLauncher.CHROME.equals(i.getPackage())) return;
            throw new ActivityNotFoundException();
        }
    }

    @Test public void shortcutOnlyFallsBackToBrowserAfterTryingAndroid() {
        try (var c = Robolectric.buildActivity(TestActivity.class, new Intent(Intent.ACTION_MAIN)).setup()) {
            TestActivity a = c.get();
            a.launch("health");
            assertEquals(2, a.attempts.size());
            assertNull(a.attempts.get(0).getPackage());
            assertTrue((a.attempts.get(0).getFlags() & Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER) != 0);
            assertEquals(PwaLauncher.CHROME, a.attempts.get(1).getPackage());
            assertEquals(PwaLauncher.ROOT + "#health", a.attempts.get(1).getDataString());
        }
    }

    @Test public void unavailableHandlersKeepJsonExportAccessible() {
        register(PwaLauncher.view(""));
        shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(MainActivity.STEPS);
        try (var c = Robolectric.buildActivity(TestActivity.class, readIntent()).setup()) {
            TestActivity a = c.get();
            a.hasChrome = false;
            a.launch("hc=Test");
            assertFalse(a.isFinishing());
            assertTrue(a.file.isEnabled());
            assertEquals(View.VISIBLE, a.file.getVisibility());
            assertTrue(a.status.getText().toString().contains("JSON"));
            assertEquals(WEBAPK, a.attempts.get(0).getPackage());
            for (Intent out : a.attempts) assertEquals(PwaLauncher.ROOT + "#hc=Test", out.getDataString());
        }
    }

    private static Intent allIntent() {
        var i=readIntent();
        return i.setData(i.getData().buildUpon().appendQueryParameter("history","all").build());
    }

    private static void grantHistory() {
        shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(MainActivity.STEPS,MainActivity.HISTORY);
    }

    @Test public void archiveIsContiguousAndIncludesBothLeapDayAndToday() {
        var today=java.time.LocalDate.of(2024,2,29);
        var plan=StepHistory.plan(today,true,StepHistory.ALL);
        assertEquals(25,plan.size());
        assertEquals(today.plusDays(1),plan.get(0).until);
        for(int i=1;i<plan.size();i++)assertEquals(plan.get(i-1).from,plan.get(i).until);
        assertEquals("2000-01-01",plan.get(plan.size()-1).from.toString());
        assertThrows(SecurityException.class,()->StepHistory.plan(today,false,StepHistory.ALL));
        var regular=StepHistory.plan(today,true,2020);
        assertEquals(5,regular.size());
        assertEquals("2021-01-01",regular.get(regular.size()-1).until.toString());
    }

    @Test public void allYearsButtonRequiresPermissionAndKeepsExplicitChoice() {
        var app=shadowOf(RuntimeEnvironment.getApplication());
        app.grantPermissions(MainActivity.STEPS);
        app.denyPermissions(MainActivity.HISTORY);
        try(var controller=Robolectric.buildActivity(MainActivity.class,allIntent()).setup()){
            var a=controller.get();
            assertTrue(a.allRequested);
            assertEquals(View.GONE,a.send.getVisibility());
            assertEquals(View.GONE,a.file.getVisibility());
            a.read(true);
            assertFalse(a.busy);
            grantHistory();a.refresh();
            assertEquals(StepHistory.ALL,a.selectedYear);
            assertEquals(View.VISIBLE,a.send.getVisibility());
            assertEquals("Alle Jahre übergeben",a.send.getText().toString());
        }
    }

    public static class FakeHistory extends TestActivity {
        List<StepHistory.Window> queries=new ArrayList<>();
        Result pending;
        @Override void query(StepHistory.Window w,Result cb) {
            queries.add(w);pending=cb;
        }
    }

    @Test public void directRequestDeliversAllYearsOnceDespiteGaps() throws Exception {
        grantHistory();
        try(var c=Robolectric.buildActivity(FakeHistory.class,allIntent()).setup()){
                var a=c.get();
                assertEquals(StepHistory.ALL,a.selectedYear);
                a.send.performClick();
                assertTrue(a.busy);
                assertFalse(a.send.isEnabled());
                assertEquals(View.VISIBLE,a.cancel.getVisibility());
                for(int y=MainActivity.today().getYear();y>=2000;y--){
                    assertTrue(a.attempts.isEmpty());
                    var w=a.queries.get(a.queries.size()-1);
                    assertEquals(y,w.from.getYear());
                    var values=new java.util.HashMap<java.time.LocalDate,Long>();
                    values.put(w.until,123L); // exclusive end is always ignored
                    if(y==2024)values.put(java.time.LocalDate.of(2024,2,29),0L);
                    if(y==2019)values.put(java.time.LocalDate.of(2019,6,2),8782L);
                    if(y==2000)values.put(w.from,27L);
                    a.pending.success(values);
                }
                assertFalse(a.busy);
                assertEquals(3,a.days.length());
                assertEquals(1,a.attempts.stream().filter(x->PwaLauncher.CHROME.equals(x.getPackage())).count());
                Intent out=a.attempts.get(a.attempts.size()-1);
                assertNull(out.getData().getQuery());
                assertTrue(out.getData().getFragment().startsWith("hc="));
                byte[] box=Base64.decode(out.getData().getFragment().substring(3),Base64.URL_SAFE | Base64.NO_WRAP);
                byte[] key=new byte[32];Arrays.fill(key,(byte)0x11);
                Cipher aes=Cipher.getInstance("AES/GCM/NoPadding");
                aes.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,box,0,12));
                JSONObject data=new JSONObject(new String(aes.doFinal(box,12,box.length-12),StandardCharsets.UTF_8));
                assertEquals("fort.months.1",data.getString("format"));
                assertEquals(3,data.getInt("count"));
                JSONObject m=data.getJSONObject("months");
                assertEquals(3,m.length());
                assertEquals(27,m.getJSONArray("2000-01").getInt(0));
                assertEquals(8782,m.getJSONArray("2019-06").getInt(1));
                assertTrue(m.getJSONArray("2024-02").isNull(27));
                assertEquals(0,m.getJSONArray("2024-02").getInt(28));
        }
    }

    @Test public void cancelLateResultErrorAndEmptyHistoryNeverSendAPartialArchive() {
        grantHistory();
        try(var c=Robolectric.buildActivity(FakeHistory.class,allIntent()).setup()){
            var a=c.get();
            a.send.performClick();
            a.pending.success(java.util.Map.of(MainActivity.today(),230L));
            var previous=a.pending;
            a.cancel.performClick();
            assertFalse(a.busy);assertNull(a.days);assertTrue(a.send.isEnabled());
            a.send.performClick();
            previous.success(java.util.Map.of(MainActivity.today(),355L));
            assertEquals(0,a.days.length());
            assertEquals(3,a.queries.size());
            a.pending.success(java.util.Map.of(MainActivity.today(),900L));
            a.pending.failure("Test");
            assertNull(a.days);assertFalse(a.busy);
            assertTrue(a.status.getText().toString().contains("Keine Daten übergeben"));
            a.send.performClick();
            for(int y=MainActivity.today().getYear();y>=2000;y--)a.pending.success(java.util.Map.of());
            assertFalse(a.busy);
            assertTrue(a.status.getText().toString().contains("Keine Tageswerte"));
            assertTrue(a.attempts.isEmpty());
        }
    }

    @Test public void denseCalendarStaysCompactAndPreservesZerosAndHoles() throws Exception {
        var data=new JSONObject();
        var end=java.time.LocalDate.of(2026,12,20);
        for(var day=java.time.LocalDate.of(2000,1,1);!day.isAfter(end);day=day.plusDays(1))data.put(day.toString(),300000);
        var packed=StepHistory.pack(data);
        assertEquals(9851,packed.getInt("count"));
        assertTrue(packed.toString().getBytes(StandardCharsets.UTF_8).length<75000);
        assertEquals(29,packed.getJSONObject("months").getJSONArray("2000-02").length());
        assertEquals(20,packed.getJSONObject("months").getJSONArray("2026-12").length());
    }

    public static class MinuteActivity extends FakeHistory {
        int calls;
        long duration;
        boolean fail,hold;
        MinuteResult receiver;
        @Override void queryMinutes(java.time.Instant start,java.time.Instant end,MinuteResult cb){
            calls++; duration+=java.time.Duration.between(start,end).toMinutes();
            receiver=cb;
            if(hold)return;
            if(fail){cb.failure();return;}
            cb.success(java.util.Map.of(start.getEpochSecond()/60,100L,end.getEpochSecond()/60,999L));
        }
    }
    private static JSONObject packet(MinuteActivity a) throws Exception {
        Intent out=a.attempts.get(a.attempts.size()-1);
        byte[] box=Base64.decode(out.getData().getFragment().substring(3),Base64.URL_SAFE | Base64.NO_WRAP);
        byte[] key=new byte[32];Arrays.fill(key,(byte)0x11);
        Cipher aes=Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,box,0,12));
        return new JSONObject(new String(aes.doFinal(box,12,box.length-12),StandardCharsets.UTF_8));
    }
    @Test public void oneDayMinuteProfileUsesViennaDaysAndEncryptedHandoff() throws Exception {
        grantHistory();
        for(String d:new String[]{"2024-03-31","2024-10-27","2024-05-01"}){
            try(var c=Robolectric.buildActivity(MinuteActivity.class,request("history=day&clock="+d)).setup()){
                var a=c.get();a.send.performClick();
                assertEquals(1,a.queries.size());
                assertEquals(d,a.queries.get(0).from.toString());
                assertEquals(java.time.LocalDate.parse(d).plusDays(1),a.queries.get(0).until);
                a.pending.success(java.util.Map.of(java.time.LocalDate.parse(d),d.endsWith("10-27")?500L:400L));
                assertEquals(d.endsWith("03-31")?1380:d.endsWith("10-27")?1500:1440,a.duration);
                var decoded=packet(a);
                assertEquals("fort.minutes.1",decoded.getString("format"));
                assertEquals(d,decoded.getString("day"));
                assertEquals(a.calls,decoded.getJSONArray("slots").length());
                assertEquals(1,decoded.getJSONObject("days").length());
            }
        }
    }
    @Test public void noPartialMinutesAfterCancelOrFailedQuery() throws Exception {
        grantHistory();
        var today=MainActivity.today();
        var intent=request("history=choose&from="+today+"&to="+today+"&clock="+today);
        try(var c=Robolectric.buildActivity(MinuteActivity.class,intent).setup()){
            var a=c.get();a.hold=true;a.send.performClick();
            a.pending.success(java.util.Map.of(today,500L));
            assertTrue(a.busy);a.cancelRead();a.receiver.success(java.util.Map.of());
            assertTrue(a.attempts.isEmpty());
            a.hold=false;a.fail=true;a.send.performClick();
            a.pending.success(java.util.Map.of(today,500L));
            var obj=packet(a);
            assertEquals(0,obj.getJSONArray("slots").length());
            assertEquals(500,obj.getJSONObject("days").getInt(today.toString()));
        }
    }
}
