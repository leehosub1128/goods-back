package db.migration;

import java.sql.SQLException;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

public class V6__allow_memory_without_photo extends BaseJavaMigration {
  @Override
  public void migrate(Context context) throws SQLException {
    // V2 left this constraint unnamed. PostgreSQL and H2 assign different names.
    String sql =
        """
        select t.constraint_name from information_schema.table_constraints t
        join information_schema.check_constraints c on c.constraint_schema=t.constraint_schema
        and c.constraint_name=t.constraint_name
        where t.table_schema=current_schema and t.table_name='discoveries'
        and lower(c.check_clause) like '%photo%' and lower(c.check_clause) like '%cloud_id%'
        """;
    try (var statement = context.getConnection().createStatement()) {
      String name;
      try (var result = statement.executeQuery(sql)) {
        if (!result.next()) throw new SQLException("Missing V2 photo constraint");
        name = result.getString(1);
        if (result.next()) throw new SQLException("Ambiguous V2 photo constraint");
      }
      statement.execute(
          "alter table discoveries drop constraint " + statement.enquoteIdentifier(name, true));
    }
  }
}
