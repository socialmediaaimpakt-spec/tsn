import { Star } from "lucide-react";

const testimonials = [
  {
    name: "Sarah Chen",
    role: "Product Designer",
    content: "The glass morphism effects are absolutely stunning. It's transformed how we approach modern design.",
    rating: 5,
  },
  {
    name: "Michael Rodriguez",
    role: "Frontend Developer",
    content: "Clean, reusable components with beautiful animations. This is exactly what we needed for our project.",
    rating: 5,
  },
  {
    name: "Emily Watson",
    role: "Creative Director",
    content: "The sophistication and attention to detail in this design system is unmatched. Our clients love it!",
    rating: 5,
  },
];

export default function TestimonialsSection() {
  return (
    <section id="testimonials" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-semibold mb-4 bg-gradient-to-r from-foreground to-primary bg-clip-text text-transparent" data-testid="text-testimonials-title">
            What People Say
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="text-testimonials-description">
            Trusted by designers and developers worldwide
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((testimonial, index) => (
            <div
              key={index}
              className="backdrop-blur-xl bg-card/40 border border-card-border/50 rounded-2xl p-8 hover-elevate transition-all duration-300"
              data-testid={`card-testimonial-${index}`}
            >
              <div className="flex gap-1 mb-4">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star
                    key={i}
                    className="w-5 h-5 fill-primary text-primary"
                    data-testid={`icon-star-${index}-${i}`}
                  />
                ))}
              </div>
              <p className="text-foreground/80 mb-6 leading-relaxed" data-testid={`text-testimonial-content-${index}`}>
                "{testimonial.content}"
              </p>
              <div className="flex items-center gap-3">
                <div className="backdrop-blur-lg bg-primary/20 border border-primary/30 rounded-full w-12 h-12 flex items-center justify-center">
                  <span className="text-lg font-semibold text-primary" data-testid={`text-testimonial-initial-${index}`}>
                    {testimonial.name.charAt(0)}
                  </span>
                </div>
                <div>
                  <div className="font-semibold text-card-foreground" data-testid={`text-testimonial-name-${index}`}>
                    {testimonial.name}
                  </div>
                  <div className="text-sm text-muted-foreground" data-testid={`text-testimonial-role-${index}`}>
                    {testimonial.role}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
