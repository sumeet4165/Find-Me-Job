package com.sumeet.portal;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import reactor.core.publisher.Flux;

/** Select exactly one credential per provider call, after the shared budget and cache. */
final class RotatingChatModel implements ChatModel {
    private final List<ChatModel> models;
    private final AtomicInteger index = new AtomicInteger();

    RotatingChatModel(List<? extends ChatModel> models) {
        if (models.isEmpty()) throw new IllegalArgumentException("No models configured");
        this.models = List.copyOf(models);
    }

    private ChatModel next() {
        return models.get(index.getAndUpdate(i -> (i+1) % models.size()));
    }

    @Override public ChatOptions getDefaultOptions() { return models.getFirst().getDefaultOptions(); }
    @Override public ChatOptions getOptions() { return models.getFirst().getOptions(); }
    @Override public ChatResponse call(Prompt prompt) { return next().call(prompt); }
    @Override public Flux<ChatResponse> stream(Prompt prompt) { return next().stream(prompt); }
}
