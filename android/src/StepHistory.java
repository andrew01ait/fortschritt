package at.fortschritt.connect;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Calendar-day aggregates only. The web importer accepts dates starting in 2000. */
final class StepHistory {
    static final int ALL = -2, LAST_30 = -1, FIRST_YEAR = 2000;
    private StepHistory() {}

    static final class Window {
        final LocalDate from, until; // until is exclusive
        Window(LocalDate from, LocalDate until) { this.from = from; this.until = until; }
    }

    static List<Window> plan(LocalDate today, boolean history, int choice) {
        List<Window> result = new ArrayList<>();
        if (choice == ALL) {
            if (!history) throw new SecurityException("Verlaufsfreigabe fehlt");
            LocalDate until = today.plusDays(1);
            // One call per calendar year, including gaps between data sources.
            for (int year = today.getYear(); year >= FIRST_YEAR; year--) {
                LocalDate jan = LocalDate.of(year, 1, 1);
                result.add(new Window(jan, until));
                until = jan;
            }
        } else {
            LocalDate[] span = bounds(today, history, choice);
            for (LocalDate day = span[0]; day.isBefore(span[1]); day = day.plusDays(90)) {
                LocalDate end = day.plusDays(90);
                result.add(new Window(day, end.isAfter(span[1]) ? span[1] : end));
            }
        }
        return result;
    }

    static LocalDate[] bounds(LocalDate day, boolean history, int year) {
        LocalDate end = day.plusDays(1);
        if (!history || year == LAST_30) return new LocalDate[]{day.minusDays(29),end};
        if (year == 0) return new LocalDate[]{day.minusYears(1).withDayOfYear(1),end};
        if (year < FIRST_YEAR || year > day.getYear()) throw new IllegalArgumentException("Ungültiges Jahr");
        LocalDate start = LocalDate.of(year,1,1);
        return new LocalDate[]{start,year == day.getYear() ? end : start.plusYears(1)};
    }

    // Only the encrypted app handoff uses this layout. A sparse month uses null
    // for missing dates and retains explicit zeros. File exports stay compatible.
    static JSONObject pack(JSONObject days) throws JSONException {
        JSONObject months = new JSONObject();
        for (Iterator<String> it = days.keys(); it.hasNext();) {
            String key = it.next();
            String month = key.substring(0,7);
            JSONArray values = months.optJSONArray(month);
            if (values == null) {
                values = new JSONArray();
                months.put(month, values);
            }
            values.put(Integer.parseInt(key.substring(8))-1, days.getLong(key));
        }
        return new JSONObject().put("format","fort.months.1").put("months",months).put("count",days.length());
    }
}
