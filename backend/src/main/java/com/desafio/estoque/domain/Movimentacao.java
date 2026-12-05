package com.desafio.estoque.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/** Registro imutável de uma entrada ou saída. Não há setters: o histórico não se edita. */
@Entity
@Table(name = "movimentacoes")
public class Movimentacao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lote_id")
    private Lote lote;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoMovimentacao tipo;

    @Column(nullable = false)
    private int quantidade;

    @Column(name = "data_hora", nullable = false)
    private Instant dataHora;

    @Column(nullable = false)
    private String observacao;

    @Column(nullable = false)
    private String usuario;

    protected Movimentacao() {
        // exigido pelo JPA
    }

    public Movimentacao(Lote lote, TipoMovimentacao tipo, int quantidade, Instant dataHora,
                        String observacao, String usuario) {
        this.lote = lote;
        this.tipo = tipo;
        this.quantidade = quantidade;
        this.dataHora = dataHora;
        this.observacao = observacao;
        this.usuario = usuario;
    }

    public Long getId() { return id; }
    public Lote getLote() { return lote; }
    public TipoMovimentacao getTipo() { return tipo; }
    public int getQuantidade() { return quantidade; }
    public Instant getDataHora() { return dataHora; }
    public String getObservacao() { return observacao; }
    public String getUsuario() { return usuario; }
}
