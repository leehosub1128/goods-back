package com.example.storeflow_back.assistance;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class AssistanceModelTests {
    private final AssistanceModel model = new AssistanceModel(false, "", "", "openai", "");
    @Test void noCredentialsNeverEnableAi() { assertThat(model.available()).isFalse(); }
    @Test void incompleteAndRefusalDoNotBecomeDrafts() {
        assertThat(model.parse("{\"status\":\"incomplete\",\"output\":[]}")).isEmpty();
        assertThat(model.parse("{\"status\":\"completed\",\"output\":[{\"content\":[{\"type\":\"refusal\",\"refusal\":\"no\"}]}]}")).isEmpty();
        assertThat(model.parse("not json")).isEmpty();
    }
    @Test void readsOutputMessageAfterReasoning() {
        assertThat(model.parse("{\"status\":\"completed\",\"output\":[{\"type\":\"reasoning\"},{\"content\":[{\"type\":\"output_text\",\"text\":\"{\\\"title\\\":\\\"test\\\"}\"}]}]}").orElseThrow().path("title").asText()).isEqualTo("test");
    }
}
