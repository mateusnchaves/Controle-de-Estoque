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
import java.time.LocalDate;

/**
 * Um lote de um produto guardado em um local. A quantidade só muda por movimentações
 * (ver {@code MovimentacaoService}), nunca por set direto.
 */
@Entity
@Table(name = "lotes")
public class Lote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "produto_id")
    private Produto produto;

    @Column(nullable = false)
    private String codigo;

    @Column(nullable = false)
    private LocalDate validade;

    @Enumerated(EnumType.STRING)
    @Column(name = "local_estoque", nullable = false)
    private LocalEstoque local;

    @Column(nullable = false)
    private int quantidade;

    protected Lote() {
        // exigido pelo JPA
    }

    public Long getId() { return id; }
    public Produto getProduto() { return produto; }
    public String getCodigo() { return codigo; }
    public LocalDate getValidade() { return validade; }
    public LocalEstoque getLocal() { return local; }
    public int getQuantidade() { return quantidade; }
}
